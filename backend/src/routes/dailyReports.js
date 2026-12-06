const express = require("express");
const DailyReport = require("../models/DailyReport");
const Department = require("../models/Department");
const Task = require("../models/Task");
const Project = require("../models/Project");
const Client = require("../models/Client");
const TimeLog = require("../models/TimeLog");
const { getAllAccounts, findAccountById, getTeamMemberIds } = require("../utils/accounts");
const { logAudit, createNotification } = require("../utils/audit");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function toDateStr(d) {
  if (!d) return "";
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function buildAutoDailyReport(targetUserId, selectedDate) {
  const [account, tasks, projects, clients, timeLogs] = await Promise.all([
    findAccountById(targetUserId),
    Task.find({ assigneeId: targetUserId }),
    Project.find(),
    Client.find(),
    TimeLog.find(),
  ]);

  const projectMap = new Map(projects.map((p) => [p._id.toString(), p.name]));
  const clientMap = new Map(clients.map((c) => [c._id.toString(), c.name]));

  const logsByTask = new Map();
  timeLogs.forEach((l) => {
    const tid = l.taskId.toString();
    if (!logsByTask.has(tid)) logsByTask.set(tid, []);
    logsByTask.get(tid).push(l);
  });

  const formatTaskRow = (t) => {
    const tj = t.toJSON();
    const projectName = tj.projectId
      ? projectMap.get(tj.projectId) || "Unassigned Project"
      : tj.clientId
      ? clientMap.get(tj.clientId) || "General"
      : "General";
    return {
      id: tj.id,
      taskKey: tj.taskKey,
      title: tj.title,
      projectId: tj.projectId || null,
      projectName,
      assignedDate: tj.date,
      dueDate: tj.dueDate || null,
      priority: tj.priority,
      status: tj.status,
      completionPercentage: tj.completionPercentage ?? 0,
      totalMinutes: tj.totalMinutes || 0,
      actualHours: tj.actualHours || Number(((tj.totalMinutes || 0) / 60).toFixed(2)),
    };
  };

  const assignedOnDate = [];
  const workedOnDate = [];
  const completedOnDate = [];
  const inProgress = [];
  const pending = [];
  const onHold = [];
  const overdue = [];

  const workedIds = new Set();
  let totalMinutesOnDate = 0;

  tasks.forEach((t) => {
    const row = formatTaskRow(t);
    const history = t.statusHistory || [];
    const taskLogs = logsByTask.get(row.id) || [];

    // 1. Assigned on selected date
    if (t.date === selectedDate) {
      assignedOnDate.push(row);
    }

    // 2. Completed on selected date (from actual statusHistory or completedAt, NOT current status alone)
    const completedOnSelectedDate =
      history.some((h) => h.toStatus === "Completed" && toDateStr(h.changedAt) === selectedDate) ||
      (t.completedAt && toDateStr(t.completedAt) === selectedDate);
    if (completedOnSelectedDate) {
      completedOnDate.push(row);
    }

    // 3. Worked on during selected date (status changed on date OR time logged on date)
    const statusChangedOnDate = history.some((h) => toDateStr(h.changedAt) === selectedDate);
    const logsOnDate = taskLogs.filter((l) => toDateStr(l.createdAt) === selectedDate);
    const loggedMinutesOnDate = logsOnDate.reduce((s, l) => s + (l.minutes || 0), 0);

    if (statusChangedOnDate || logsOnDate.length > 0 || (t.date === selectedDate && row.totalMinutes > 0)) {
      if (!workedIds.has(row.id)) {
        workedIds.add(row.id);
        workedOnDate.push(row);
        totalMinutesOnDate += loggedMinutesOnDate > 0 ? loggedMinutesOnDate : row.totalMinutes;
      }
    }

    // 4. Current active/carry-forward buckets (deduplicated)
    if (t.status === "In Progress") inProgress.push(row);
    else if (t.status === "Pending") pending.push(row);
    else if (t.status === "On Hold") onHold.push(row);

    // 5. Overdue as of selectedDate
    if (t.dueDate && t.dueDate < selectedDate && t.status !== "Completed" && t.status !== "Cancelled") {
      overdue.push(row);
    }
  });

  // Project-wise summary across worked + active tasks
  const projAgg = {};
  const uniqueAll = new Map();
  [...assignedOnDate, ...workedOnDate, ...completedOnDate, ...inProgress, ...pending, ...onHold].forEach(
    (r) => uniqueAll.set(r.id, r)
  );
  uniqueAll.forEach((r) => {
    const key = r.projectName;
    if (!projAgg[key]) {
      projAgg[key] = {
        projectName: key,
        totalTasks: 0,
        completedCount: 0,
        inProgressCount: 0,
        pendingCount: 0,
        totalMinutes: 0,
      };
    }
    projAgg[key].totalTasks += 1;
    if (r.status === "Completed") projAgg[key].completedCount += 1;
    else if (r.status === "In Progress") projAgg[key].inProgressCount += 1;
    else if (r.status === "Pending") projAgg[key].pendingCount += 1;
    projAgg[key].totalMinutes += r.totalMinutes || 0;
  });

  return {
    employee: account ? account.json : null,
    date: selectedDate,
    assignedOnDate,
    workedOnDate,
    completedOnDate,
    inProgress,
    pending,
    onHold,
    overdue,
    projectSummary: Object.values(projAgg),
    totalMinutes: totalMinutesOnDate,
    totalHours: Number((totalMinutesOnDate / 60).toFixed(2)),
  };
}

// Auto-generated Daily Report endpoint
router.get("/auto", requireAuth, async (req, res) => {
  try {
    const selectedDate = req.query.date ? String(req.query.date) : toDateStr(new Date());
    let targetUserId = req.user.id;

    if (req.query.userId && req.query.userId !== req.user.id) {
      if (req.user.role === "EMPLOYEE") {
        return res.status(403).json({ error: "Forbidden" });
      }
      if (req.user.role === "MANAGER") {
        const teamIds = await getTeamMemberIds(req.user.id);
        if (!teamIds.includes(String(req.query.userId))) {
          return res.status(403).json({ error: "Forbidden: Not in your team" });
        }
      }
      targetUserId = String(req.query.userId);
    }

    const [autoReport, existingSubmission] = await Promise.all([
      buildAutoDailyReport(targetUserId, selectedDate),
      DailyReport.findOne({ userId: targetUserId, date: selectedDate }),
    ]);

    return res.json({
      autoReport,
      submission: existingSubmission ? existingSubmission.toJSON() : null,
    });
  } catch (err) {
    console.error("Auto daily report error:", err);
    return res.status(500).json({ error: "Failed to generate automatic daily report" });
  }
});

// Get submitted daily reports history (role-scoped)
router.get("/", requireAuth, async (req, res) => {
  try {
    const { dateFrom, dateTo, userId, departmentId } = req.query;

    const [reports, accounts, departments] = await Promise.all([
      DailyReport.find().sort({ date: -1, createdAt: -1 }),
      getAllAccounts(),
      Department.find(),
    ]);

    const userMap = new Map(accounts.map((a) => [a.id, a]));
    const deptMap = new Map(departments.map((d) => [d._id.toString(), d.name]));

    let allowedUserIds = null;
    if (req.user.role === "EMPLOYEE") {
      allowedUserIds = new Set([req.user.id]);
    } else if (req.user.role === "MANAGER") {
      const teamIds = await getTeamMemberIds(req.user.id);
      allowedUserIds = new Set([req.user.id, ...teamIds]);
    }

    let filtered = reports.map((r) => {
      const rj = r.toJSON();
      const author = userMap.get(rj.userId);
      const reviewer = rj.reviewedBy ? userMap.get(rj.reviewedBy) : null;
      return {
        ...rj,
        userName: author?.name || "Unknown",
        userEmail: author?.email || "",
        userRole: author?.role || "EMPLOYEE",
        departmentId: author?.departmentId || null,
        departmentName: author?.departmentId ? deptMap.get(author.departmentId) || null : null,
        reviewerName: reviewer?.name || null,
      };
    });

    if (allowedUserIds) {
      filtered = filtered.filter((r) => allowedUserIds.has(r.userId));
    }
    if (dateFrom) filtered = filtered.filter((r) => r.date >= String(dateFrom));
    if (dateTo) filtered = filtered.filter((r) => r.date <= String(dateTo));
    if (userId && userId !== "ALL") filtered = filtered.filter((r) => r.userId === String(userId));
    if (departmentId && departmentId !== "ALL") {
      filtered = filtered.filter((r) => r.departmentId === String(departmentId));
    }

    return res.json({ reports: filtered });
  } catch (err) {
    console.error("Get daily reports error:", err);
    return res.status(500).json({ error: "Failed to fetch daily reports" });
  }
});

// Submit / confirm automatic daily report (no manual task text required)
router.post("/", requireAuth, async (req, res) => {
  try {
    const { date, challenges, remarks } = req.body;
    const reportDate = date || toDateStr(new Date());

    const existing = await DailyReport.findOne({ userId: req.user.id, date: reportDate });
    if (existing) {
      return res.status(409).json({
        error: `You have already confirmed your daily report for ${reportDate}. You can update your remarks below.`,
      });
    }

    const auto = await buildAutoDailyReport(req.user.id, reportDate);
    const completedText =
      auto.completedOnDate.length > 0
        ? auto.completedOnDate.map((t) => `${t.taskKey}: ${t.title} (${t.projectName})`).join("\n")
        : "No tasks completed on this date.";

    const report = await DailyReport.create({
      userId: req.user.id,
      date: reportDate,
      completedWork: completedText,
      inProgressWork: auto.inProgress.map((t) => `${t.taskKey}: ${t.title}`).join("\n"),
      pendingTasks: auto.pending.map((t) => `${t.taskKey}: ${t.title}`).join("\n"),
      challenges: String(challenges || "").trim(),
      totalHours: auto.totalHours,
      autoSummary: {
        assignedCount: auto.assignedOnDate.length,
        workedCount: auto.workedOnDate.length,
        completedCount: auto.completedOnDate.length,
        inProgressCount: auto.inProgress.length,
        pendingCount: auto.pending.length,
        onHoldCount: auto.onHold.length,
        overdueCount: auto.overdue.length,
        projectSummary: auto.projectSummary,
      },
      remarks: String(remarks || "").trim(),
      status: "SUBMITTED",
    });

    await logAudit({
      actor: req.user,
      action: "DAILY_REPORT_SUBMITTED",
      entityType: "DailyReport",
      entityId: report._id,
      details: `Confirmed automatic daily report for ${reportDate}`,
    });

    return res.status(201).json({ report: report.toJSON() });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        error: "A daily report for this date already exists. Please update it instead.",
      });
    }
    console.error("Create daily report error:", err);
    return res.status(500).json({ error: "Failed to submit daily report" });
  }
});

// Update remarks/challenges or Manager/Admin review
router.put("/:id", requireAuth, async (req, res) => {
  try {
    const report = await DailyReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ error: "Daily report not found" });
    }

    const isOwner = report.userId.toString() === req.user.id;
    const isManagerOrAdmin = req.user.role === "ADMIN" || req.user.role === "MANAGER";

    if (!isOwner && !isManagerOrAdmin) {
      return res.status(403).json({ error: "Forbidden" });
    }

    if (req.user.role === "MANAGER" && !isOwner) {
      const teamIds = await getTeamMemberIds(req.user.id);
      if (!teamIds.includes(report.userId.toString())) {
        return res.status(403).json({ error: "Forbidden: Not in your team" });
      }
    }

    const { challenges, remarks, managerFeedback, status } = req.body;

    if (isOwner) {
      if (challenges !== undefined) report.challenges = String(challenges || "").trim();
      if (remarks !== undefined) report.remarks = String(remarks || "").trim();

      // Refresh auto-generated snapshot from latest task activity
      const auto = await buildAutoDailyReport(report.userId.toString(), report.date);
      report.totalHours = auto.totalHours;
      report.completedWork =
        auto.completedOnDate.length > 0
          ? auto.completedOnDate.map((t) => `${t.taskKey}: ${t.title} (${t.projectName})`).join("\n")
          : "No tasks completed on this date.";
      report.autoSummary = {
        assignedCount: auto.assignedOnDate.length,
        workedCount: auto.workedOnDate.length,
        completedCount: auto.completedOnDate.length,
        inProgressCount: auto.inProgress.length,
        pendingCount: auto.pending.length,
        onHoldCount: auto.onHold.length,
        overdueCount: auto.overdue.length,
        projectSummary: auto.projectSummary,
      };
    }

    if (isManagerOrAdmin && (managerFeedback !== undefined || status === "REVIEWED")) {
      if (managerFeedback !== undefined) report.managerFeedback = String(managerFeedback || "").trim();
      report.status = "REVIEWED";
      report.reviewedBy = req.user.id;
      report.reviewedAt = new Date();

      if (!isOwner) {
        await createNotification({
          userId: report.userId,
          type: "MANAGER_COMMENT",
          title: "Daily Report Reviewed",
          message: `${req.user.name} reviewed your daily report for ${report.date}.`,
          link: "/daily-reports",
        });
      }
    }

    await report.save();

    await logAudit({
      actor: req.user,
      action: "DAILY_REPORT_UPDATED",
      entityType: "DailyReport",
      entityId: report._id,
      details: `Updated daily report for ${report.date}`,
    });

    return res.json({ report: report.toJSON() });
  } catch (err) {
    console.error("Update daily report error:", err);
    return res.status(500).json({ error: "Failed to update daily report" });
  }
});

module.exports = router;
