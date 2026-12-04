const express = require("express");
const Task = require("../models/Task");
const Client = require("../models/Client");
const Module = require("../models/Module");
const {
  STATUS_LIST,
  isDoneStatus,
  isInProgressStatus,
  isBlockedOrChangesStatus,
} = require("../config/constants");

const router = express.Router();

function formatMinutes(minutes) {
  if (!minutes) return "0m";
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

router.get("/", async (req, res) => {
  try {
    const period = req.query.period || "all";
    const groupBy = req.query.groupBy || "client";

    const [allTasks, allClients, allModules] = await Promise.all([
      Task.find(),
      Client.find().sort({ sortOrder: 1 }),
      Module.find().sort({ sortOrder: 1 }),
    ]);

    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.name]));

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day + (day === 0 ? -6 : 1));
    const weekStartStr = startOfWeek.toISOString().split("T")[0];
    const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

    let periodTasks = allTasks;
    if (period === "today") periodTasks = allTasks.filter((t) => t.date === todayStr);
    else if (period === "week") periodTasks = allTasks.filter((t) => t.date >= weekStartStr);
    else if (period === "month") periodTasks = allTasks.filter((t) => t.date >= monthStartStr);

    const todayTasks = allTasks.filter((t) => t.date === todayStr);
    const weekTasks = allTasks.filter((t) => t.date >= weekStartStr);
    const monthTasks = allTasks.filter((t) => t.date >= monthStartStr);

    const todayMinutes = todayTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const weekMinutes = weekTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const monthMinutes = monthTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const totalMinutes = periodTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);

    const clientAgg = {};
    allClients.forEach((c) => {
      const id = c._id.toString();
      clientAgg[id] = { id, name: c.name, minutes: 0, taskCount: 0 };
    });
    periodTasks.forEach((t) => {
      const cid = t.clientId?.toString();
      if (cid && clientAgg[cid]) {
        clientAgg[cid].minutes += t.totalMinutes || 0;
        clientAgg[cid].taskCount += 1;
      }
    });

    const timeByClient = Object.values(clientAgg)
      .map((c) => ({
        ...c,
        formattedTime: formatMinutes(c.minutes),
        hours: Number((c.minutes / 60).toFixed(1)),
      }))
      .filter((c) => c.taskCount > 0 || period === "all");

    const moduleAgg = {};
    allModules.forEach((m) => {
      const id = m._id.toString();
      moduleAgg[id] = {
        id,
        name: m.name,
        clientName: m.clientId ? clientMap.get(m.clientId.toString()) || "All Clients" : "All Clients",
        minutes: 0,
        taskCount: 0,
      };
    });
    periodTasks.forEach((t) => {
      const mid = t.moduleId?.toString();
      if (mid && moduleAgg[mid]) {
        moduleAgg[mid].minutes += t.totalMinutes || 0;
        moduleAgg[mid].taskCount += 1;
      }
    });

    const timeByModule = Object.values(moduleAgg)
      .map((m) => ({
        ...m,
        formattedTime: formatMinutes(m.minutes),
        hours: Number((m.minutes / 60).toFixed(1)),
      }))
      .filter((m) => m.taskCount > 0);

    const statusMap = {};
    STATUS_LIST.forEach((s) => {
      statusMap[s] = { status: s, count: 0, minutes: 0 };
    });
    periodTasks.forEach((t) => {
      if (!statusMap[t.status]) statusMap[t.status] = { status: t.status, count: 0, minutes: 0 };
      statusMap[t.status].count += 1;
      statusMap[t.status].minutes += t.totalMinutes || 0;
    });
    const tasksByStatus = Object.values(statusMap).filter((s) => s.count > 0);

    const dateAgg = {};
    periodTasks.forEach((t) => {
      if (!dateAgg[t.date]) dateAgg[t.date] = { date: t.date, minutes: 0, count: 0 };
      dateAgg[t.date].minutes += t.totalMinutes || 0;
      dateAgg[t.date].count += 1;
    });
    const timeByDate = Object.values(dateAgg)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({ ...d, hours: Number((d.minutes / 60).toFixed(1)) }));

    return res.json({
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
  } catch (err) {
    console.error("Fetch reports error:", err);
    return res.status(500).json({ error: "Failed to generate report" });
  }
});

module.exports = router;
