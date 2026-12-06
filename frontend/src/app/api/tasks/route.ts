import { NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, clients, modules, users, activities, timeLogs } from "@/db/schema";
import { desc } from "drizzle-orm";
import { calculateMinutesFromTimes } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.toLowerCase().trim();
    const status = searchParams.get("status");
    const deploy = searchParams.get("deploy");
    const priority = searchParams.get("priority");
    const clientIdParam = searchParams.get("clientId");
    const moduleIdParam = searchParams.get("moduleId");
    const assigneeIdParam = searchParams.get("assigneeId");
    const issueTypeParam = searchParams.get("issueType");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");

    const allTasks = await db.select().from(tasks).orderBy(desc(tasks.createdAt));
    const allClients = await db.select().from(clients);
    const allModules = await db.select().from(modules);
    const allUsers = await db.select().from(users);

    const clientMap = new Map(allClients.map((c) => [c.id, c]));
    const moduleMap = new Map(allModules.map((m) => [m.id, m]));
    const userMap = new Map(
      allUsers.map((u) => [
        u.id,
        { id: u.id, name: u.name, email: u.email, role: u.role, avatarUrl: u.avatarUrl },
      ])
    );

    let filtered = allTasks;

    if (search) {
      filtered = filtered.filter(
        (t) =>
          t.title.toLowerCase().includes(search) ||
          t.taskKey.toLowerCase().includes(search) ||
          (t.description && t.description.toLowerCase().includes(search))
      );
    }

    if (status && status !== "ALL") {
      const statuses = status.split(",").map((s) => s.trim()).filter(Boolean);
      filtered = filtered.filter((t) => statuses.includes(t.status));
    }

    if (deploy && deploy !== "ALL") {
      const deploys = deploy.split(",").map((d) => d.trim()).filter(Boolean);
      filtered = filtered.filter((t) =>
        deploys.includes("NONE") ? !t.deploy || deploys.includes(t.deploy) : Boolean(t.deploy && deploys.includes(t.deploy))
      );
    }

    if (priority && priority !== "ALL") {
      filtered = filtered.filter((t) => t.priority === priority);
    }

    if (clientIdParam && clientIdParam !== "ALL") {
      const clientIds = clientIdParam
        .split(",")
        .map((id) => parseInt(id.trim(), 10))
        .filter((n) => !isNaN(n));
      if (clientIds.length > 0) {
        filtered = filtered.filter((t) => clientIds.includes(t.clientId));
      }
    }

    if (moduleIdParam && moduleIdParam !== "ALL") {
      const moduleIds = moduleIdParam
        .split(",")
        .map((id) => parseInt(id.trim(), 10))
        .filter((n) => !isNaN(n));
      if (moduleIds.length > 0) {
        filtered = filtered.filter((t) => t.moduleId !== null && moduleIds.includes(t.moduleId));
      }
    }

    if (assigneeIdParam && assigneeIdParam !== "ALL") {
      if (assigneeIdParam === "UNASSIGNED") {
        filtered = filtered.filter((t) => !t.assigneeId);
      } else {
        const aId = parseInt(assigneeIdParam, 10);
        if (!isNaN(aId)) {
          filtered = filtered.filter((t) => t.assigneeId === aId);
        }
      }
    }

    if (issueTypeParam && issueTypeParam !== "ALL") {
      filtered = filtered.filter((t) => (t.issueType || "TASK") === issueTypeParam);
    }

    if (dateFrom) {
      filtered = filtered.filter((t) => t.date >= dateFrom);
    }

    if (dateTo) {
      filtered = filtered.filter((t) => t.date <= dateTo);
    }

    const tasksWithRelations = filtered.map((task) => ({
      ...task,
      client: clientMap.get(task.clientId) || null,
      module: task.moduleId ? moduleMap.get(task.moduleId) || null : null,
      assignee: task.assigneeId ? userMap.get(task.assigneeId) || null : null,
    }));

    const totalMinutes = tasksWithRelations.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);

    // Daily total minutes per date (for the sheet's Total Time column)
    const dailyTotals: Record<string, number> = {};
    allTasks.forEach((t) => {
      dailyTotals[t.date] = (dailyTotals[t.date] || 0) + (t.totalMinutes || 0);
    });

    return NextResponse.json({
      tasks: tasksWithRelations,
      totalCount: tasksWithRelations.length,
      totalMinutes,
      dailyTotals,
    });
  } catch (error) {
    console.error("Fetch tasks error:", error);
    return NextResponse.json({ error: "Failed to fetch tasks" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const body = await request.json();
    const {
      title,
      description,
      date,
      clientId,
      moduleId,
      assigneeId,
      status,
      deploy,
      priority,
      issueType,
      storyPoints,
      startTime,
      endTime,
      totalMinutes: manualMinutes,
    } = body;

    if (!title || !clientId || !date) {
      return NextResponse.json({ error: "Title, Client, and Date are required" }, { status: 400 });
    }

    // Auto-generate task key: find max TSK-xxx
    const existingTasks = await db.select({ taskKey: tasks.taskKey }).from(tasks);
    let nextNum = 1;
    existingTasks.forEach((t) => {
      const match = t.taskKey.match(/TSK-(\d+)/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num >= nextNum) nextNum = num + 1;
      }
    });
    const taskKey = `TSK-${String(nextNum).padStart(3, "0")}`;

    // Calculate total minutes:
    // If times are provided, calculate diff. Otherwise use manualMinutes if provided, or 0.
    let totalMinutes = 0;
    if (startTime && endTime) {
      totalMinutes = calculateMinutesFromTimes(startTime, endTime);
    } else if (typeof manualMinutes === "number") {
      totalMinutes = manualMinutes;
    }

    const [newTask] = await db
      .insert(tasks)
      .values({
        taskKey,
        title: title.trim(),
        description: description ? description.trim() : null,
        date,
        clientId: parseInt(clientId, 10),
        moduleId: moduleId ? parseInt(moduleId, 10) : null,
        assigneeId: assigneeId ? parseInt(assigneeId, 10) : user?.id ? Number(user.id) : null,
        status: status || "Pending",
        deploy: deploy || null,
        priority: priority || "MEDIUM",
        issueType: issueType || "TASK",
        storyPoints: storyPoints !== undefined && storyPoints !== null && storyPoints !== "" ? parseInt(String(storyPoints), 10) : null,
        startTime: startTime || null,
        endTime: endTime || null,
        totalMinutes,
        isTimerRunning: false,
      })
      .returning();

    // If times were supplied, record initial time log
    if (startTime && endTime && totalMinutes > 0) {
      await db.insert(timeLogs).values({
        taskId: newTask.id,
        startTime,
        endTime,
        minutes: totalMinutes,
        note: "Initial time logged",
      });
    }

    // Record activity
    await db.insert(activities).values({
      taskId: newTask.id,
      userId: user?.id ? Number(user.id) : null,
      action: "CREATED",
      details: `Created task ${taskKey}: "${title}"`,
    });

    return NextResponse.json({ task: newTask }, { status: 201 });
  } catch (error) {
    console.error("Create task error:", error);
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}
