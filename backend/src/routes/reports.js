const express = require("express");
const Task = require("../models/Task");
const Client = require("../models/Client");
const Module = require("../models/Module");
const Department = require("../models/Department");
const Project = require("../models/Project");
const DailyReport = require("../models/DailyReport");
const { getAllAccounts, getTeamMemberIds } = require("../utils/accounts");
const { requireAuth } = require("../middleware/auth");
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

router.get("/", requireAuth, async (req, res) => {
  try {
    const period = req.query.period || "all";
    const groupBy = req.query.groupBy || "client";
    const { dateFrom, dateTo, employeeId, departmentId, projectId, status, priority } = req.query;

    const [rawTasks, allClients, allProjects, allModules, allDepts, allAccounts, allDailyReports] =
      await Promise.all([
        Task.find(),
        Client.find().sort({ sortOrder: 1 }),
        Project.find().sort({ name: 1 }),
        Module.find().sort({ sortOrder: 1 }),
        Department.find().sort({ name: 1 }),
        getAllAccounts(),
        DailyReport.find(),
      ]);

    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.name]));
    const deptMap = new Map(allDepts.map((d) => [d._id.toString(), d.name]));

    let allowedUserIds = null;
    if (req.user.role === "EMPLOYEE") {
      allowedUserIds = new Set([req.user.id]);
    } else if (req.user.role === "MANAGER") {
      const teamIds = await getTeamMemberIds(req.user.id);
      allowedUserIds = new Set([req.user.id, ...teamIds]);
    }

    const allTasks = allowedUserIds
      ? rawTasks.filter(
          (t) =>
            (t.assigneeId && allowedUserIds.has(t.assigneeId.toString())) ||
            (t.assignedBy && allowedUserIds.has(t.assignedBy.toString()))
        )
      : rawTasks;

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - day + (day === 0 ? -6 : 1));
    const weekStartStr = startOfWeek.toISOString().split("T")[0];
    const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;

    let periodTasks = allTasks;
    if (dateFrom || dateTo) {
      if (dateFrom) periodTasks = periodTasks.filter((t) => t.date >= String(dateFrom));
      if (dateTo) periodTasks = periodTasks.filter((t) => t.date <= String(dateTo));
    } else {
      if (period === "today") periodTasks = allTasks.filter((t) => t.date === todayStr);
      else if (period === "week") periodTasks = allTasks.filter((t) => t.date >= weekStartStr);
      else if (period === "month") periodTasks = allTasks.filter((t) => t.date >= monthStartStr);
    }

    if (employeeId && employeeId !== "ALL") {
      periodTasks = periodTasks.filter((t) => t.assigneeId?.toString() === String(employeeId));
    }
    if (departmentId && departmentId !== "ALL") {
      periodTasks = periodTasks.filter((t) => t.departmentId?.toString() === String(departmentId));
    }
    if (projectId && projectId !== "ALL") {
      periodTasks = periodTasks.filter((t) => t.projectId?.toString() === String(projectId));
    }
    if (status && status !== "ALL") {
      periodTasks = periodTasks.filter((t) => t.status === String(status));
    }
    if (priority && priority !== "ALL") {
      periodTasks = periodTasks.filter((t) => t.priority === String(priority));
    }

    const todayTasks = allTasks.filter((t) => t.date === todayStr);
    const weekTasks = allTasks.filter((t) => t.date >= weekStartStr);
    const monthTasks = allTasks.filter((t) => t.date >= monthStartStr);

    const todayMinutes = todayTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const weekMinutes = weekTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const monthMinutes = monthTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);
    const totalMinutes = periodTasks.reduce((s, t) => s + (t.totalMinutes || 0), 0);

    const overdueTasks = periodTasks.filter(
      (t) => t.dueDate && t.dueDate < todayStr && !isDoneStatus(t.status) && t.status !== "Cancelled"
    );

    const employees = allAccounts.filter((a) => a.role !== "ADMIN");
    const scopedEmployees = allowedUserIds
      ? employees.filter((e) => allowedUserIds.has(e.id))
      : employees;
    const activeEmployees = scopedEmployees.filter((e) => e.isActive !== false);

    const todaySubmittedIds = new Set(
      allDailyReports.filter((r) => r.date === todayStr).map((r) => r.userId.toString())
    );
    const submittedCount = activeEmployees.filter((e) => todaySubmittedIds.has(e.id)).length;
    const dailyReportSubmissionRate =
      activeEmployees.length > 0 ? Math.round((submittedCount / activeEmployees.length) * 100) : 0;

    // Client aggregation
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

    // Module aggregation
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

    // Department productivity
    const deptAgg = {};
    allDepts.forEach((d) => {
      const id = d._id.toString();
      deptAgg[id] = { id, name: d.name, minutes: 0, taskCount: 0, completedCount: 0 };
    });
    periodTasks.forEach((t) => {
      const did = t.departmentId?.toString();
      if (did && deptAgg[did]) {
        deptAgg[did].minutes += t.totalMinutes || 0;
        deptAgg[did].taskCount += 1;
        if (isDoneStatus(t.status)) deptAgg[did].completedCount += 1;
      }
    });
    const productivityByDepartment = Object.values(deptAgg).map((d) => ({
      ...d,
      formattedTime: formatMinutes(d.minutes),
      hours: Number((d.minutes / 60).toFixed(1)),
      completionRate: d.taskCount > 0 ? Math.round((d.completedCount / d.taskCount) * 100) : 0,
    }));

    // Employee completion breakdown
    const empAgg = {};
    scopedEmployees.forEach((e) => {
      empAgg[e.id] = {
        id: e.id,
        name: e.name,
        departmentName: e.departmentId ? deptMap.get(e.departmentId) || "Unassigned" : "Unassigned",
        minutes: 0,
        taskCount: 0,
        completedCount: 0,
        overdueCount: 0,
      };
    });
    periodTasks.forEach((t) => {
      const eid = t.assigneeId?.toString();
      if (eid && empAgg[eid]) {
        empAgg[eid].minutes += t.totalMinutes || 0;
        empAgg[eid].taskCount += 1;
        if (isDoneStatus(t.status)) empAgg[eid].completedCount += 1;
        if (t.dueDate && t.dueDate < todayStr && !isDoneStatus(t.status) && t.status !== "Cancelled") {
          empAgg[eid].overdueCount += 1;
        }
      }
    });
    const completionByEmployee = Object.values(empAgg).map((e) => ({
      ...e,
      formattedTime: formatMinutes(e.minutes),
      hours: Number((e.minutes / 60).toFixed(1)),
      completionRate: e.taskCount > 0 ? Math.round((e.completedCount / e.taskCount) * 100) : 0,
    }));

    // Status aggregation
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

    // Date aggregation
    const dateAgg = {};
    periodTasks.forEach((t) => {
      if (!dateAgg[t.date]) dateAgg[t.date] = { date: t.date, minutes: 0, count: 0 };
      dateAgg[t.date].minutes += t.totalMinutes || 0;
      dateAgg[t.date].count += 1;
    });
    const timeByDate = Object.values(dateAgg)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({ ...d, hours: Number((d.minutes / 60).toFixed(1)) }));

    const activeProjects = allProjects.filter((p) => p.status === "In Progress" || p.status === "Planning");

    return res.json({
      summary: {
        totalTasks: periodTasks.length,
        todayTasksCount: todayTasks.length,
        pendingCount: periodTasks.filter((t) => t.status === "Pending").length,
        inProgressCount: periodTasks.filter((t) => isInProgressStatus(t.status)).length,
        doneCount: periodTasks.filter((t) => isDoneStatus(t.status)).length,
        blockedCount: periodTasks.filter((t) => isBlockedOrChangesStatus(t.status)).length,
        onHoldCount: periodTasks.filter((t) => t.status === "On Hold").length,
        overdueCount: overdueTasks.length,
        totalProjects: allProjects.length,
        activeProjects: activeProjects.length,
        totalEmployees: scopedEmployees.length,
        activeEmployees: activeEmployees.length,
        dailyReportSubmissionRate,
        todayDailyReportSubmitted: todaySubmittedIds.has(req.user.id),
        totalMinutes,
        todayMinutes,
        weekMinutes,
        monthMinutes,
      },
      timeByClient,
      timeByModule,
      tasksByStatus,
      timeByDate,
      productivityByDepartment,
      completionByEmployee,
      period,
      groupBy,
    });
  } catch (err) {
    console.error("Fetch reports error:", err);
    return res.status(500).json({ error: "Failed to generate report" });
  }
});

module.exports = router;
