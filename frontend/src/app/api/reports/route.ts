import { NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, clients, modules } from "@/db/schema";
import { formatMinutes } from "@/lib/utils";
import { STATUS_LIST, isDoneStatus, isInProgressStatus, isBlockedOrChangesStatus } from "@/lib/constants";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "all"; // 'today' | 'week' | 'month' | 'all'
    const groupBy = searchParams.get("groupBy") || "client"; // 'client' | 'module' | 'status'

    const allTasks = await db.select().from(tasks);
    const allClients = await db.select().from(clients);
    const allModules = await db.select().from(modules);

    const clientMap = new Map(allClients.map((c) => [c.id, c.name]));
    const moduleMap = new Map(allModules.map((m) => [m.id, m.name]));

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    // Compute start of week (Monday) and start of month
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diffToMonday = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diffToMonday);
    const weekStartStr = startOfWeek.toISOString().split("T")[0];

    const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

    // Filter tasks based on period
    let periodTasks = allTasks;
    if (period === "today") {
      periodTasks = allTasks.filter((t) => t.date === todayStr);
    } else if (period === "week") {
      periodTasks = allTasks.filter((t) => t.date >= weekStartStr);
    } else if (period === "month") {
      periodTasks = allTasks.filter((t) => t.date >= monthStartStr);
    }

    // High level metrics
    const todayTasks = allTasks.filter((t) => t.date === todayStr);
    const weekTasks = allTasks.filter((t) => t.date >= weekStartStr);
    const monthTasks = allTasks.filter((t) => t.date >= monthStartStr);

    const todayMinutes = todayTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const weekMinutes = weekTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const monthMinutes = monthTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const totalMinutes = periodTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);

    // Grouping by Client
    const clientAgg: Record<string, { id: number; name: string; minutes: number; taskCount: number }> = {};
    allClients.forEach((c) => {
      clientAgg[c.id] = { id: c.id, name: c.name, minutes: 0, taskCount: 0 };
    });
    periodTasks.forEach((t) => {
      if (clientAgg[t.clientId]) {
        clientAgg[t.clientId].minutes += t.totalMinutes || 0;
        clientAgg[t.clientId].taskCount += 1;
      }
    });

    const timeByClient = Object.values(clientAgg)
      .map((c) => ({
        ...c,
        formattedTime: formatMinutes(c.minutes),
        hours: Number((c.minutes / 60).toFixed(1)),
      }))
      .filter((c) => c.taskCount > 0 || period === "all");

    // Grouping by Module
    const moduleAgg: Record<
      string,
      { id: number; name: string; clientName: string; minutes: number; taskCount: number }
    > = {};
    allModules.forEach((m) => {
      moduleAgg[m.id] = {
        id: m.id,
        name: m.name,
        clientName: m.clientId ? clientMap.get(m.clientId) || "All Clients" : "All Clients",
        minutes: 0,
        taskCount: 0,
      };
    });
    periodTasks.forEach((t) => {
      if (t.moduleId && moduleAgg[t.moduleId]) {
        moduleAgg[t.moduleId].minutes += t.totalMinutes || 0;
        moduleAgg[t.moduleId].taskCount += 1;
      }
    });

    const timeByModule = Object.values(moduleAgg)
      .map((m) => ({
        ...m,
        formattedTime: formatMinutes(m.minutes),
        hours: Number((m.minutes / 60).toFixed(1)),
      }))
      .filter((m) => m.taskCount > 0);

    // Grouping by Status
    const statusMap: Record<string, { status: string; count: number; minutes: number }> = {};
    STATUS_LIST.forEach((s) => {
      statusMap[s] = { status: s, count: 0, minutes: 0 };
    });

    periodTasks.forEach((t) => {
      if (!statusMap[t.status]) {
        statusMap[t.status] = { status: t.status, count: 0, minutes: 0 };
      }
      statusMap[t.status].count += 1;
      statusMap[t.status].minutes += t.totalMinutes || 0;
    });

    const tasksByStatus = Object.values(statusMap).filter((s) => s.count > 0);

    // Time by Date (last 14 days)
    const dateAgg: Record<string, { date: string; minutes: number; count: number }> = {};
    periodTasks.forEach((t) => {
      if (!dateAgg[t.date]) {
        dateAgg[t.date] = { date: t.date, minutes: 0, count: 0 };
      }
      dateAgg[t.date].minutes += t.totalMinutes || 0;
      dateAgg[t.date].count += 1;
    });

    const timeByDate = Object.values(dateAgg)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        ...d,
        hours: Number((d.minutes / 60).toFixed(1)),
      }));

    return NextResponse.json({
      summary: {
        totalTasks: periodTasks.length,
        todayTasksCount: todayTasks.length,
        inProgressCount: allTasks.filter((t) => isInProgressStatus(t.status)).length,
        doneCount: allTasks.filter((t) => isDoneStatus(t.status)).length,
        blockedCount: allTasks.filter((t) => isBlockedOrChangesStatus(t.status)).length,
        totalMinutes,
        todayMinutes,
        weekMinutes,
        monthMinutes,
      },
      timeByClient,
      timeByModule,
      tasksByStatus,
      timeByDate,
      period,
      groupBy,
    });
  } catch (error) {
    console.error("Fetch reports error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
