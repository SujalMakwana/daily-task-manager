const express = require("express");
const Task = require("../models/Task");
const Client = require("../models/Client");
const Module = require("../models/Module");
const User = require("../models/User");
const TimeLog = require("../models/TimeLog");
const Comment = require("../models/Comment");
const Activity = require("../models/Activity");
const { optionalAuth } = require("../middleware/auth");

const router = express.Router();

function calculateMinutesFromTimes(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = String(startTime).split(":").map(Number);
  const [eh, em] = String(endTime).split(":").map(Number);
  if ([sh, sm, eh, em].some(isNaN)) return 0;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff >= 0 ? diff : diff + 24 * 60;
}

router.get("/", async (req, res) => {
  try {
    const {
      search,
      status,
      deploy,
      priority,
      clientId,
      moduleId,
      assigneeId,
      issueType,
      dateFrom,
      dateTo,
    } = req.query;

    const [allTasks, allClients, allModules, allUsers] = await Promise.all([
      Task.find().sort({ createdAt: -1 }),
      Client.find(),
      Module.find(),
      User.find(),
    ]);

    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.toJSON()]));
    const moduleMap = new Map(allModules.map((m) => [m._id.toString(), m.toJSON()]));
    const userMap = new Map(allUsers.map((u) => [u._id.toString(), u.toJSON()]));

    const dailyTotals = {};
    allTasks.forEach((t) => {
      dailyTotals[t.date] = (dailyTotals[t.date] || 0) + (t.totalMinutes || 0);
    });

    let filtered = allTasks.map((t) => t.toJSON());

    if (search && String(search).trim()) {
      const q = String(search).toLowerCase().trim();
      filtered = filtered.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.taskKey.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q))
      );
    }

    if (status && status !== "ALL") {
      const statuses = String(status).split(",").map((s) => s.trim()).filter(Boolean);
      filtered = filtered.filter((t) => statuses.includes(t.status));
    }

    if (deploy && deploy !== "ALL") {
      const deploys = String(deploy).split(",").map((d) => d.trim()).filter(Boolean);
      filtered = filtered.filter((t) =>
        deploys.includes("NONE")
          ? !t.deploy || deploys.includes(t.deploy)
          : Boolean(t.deploy && deploys.includes(t.deploy))
      );
    }

    if (priority && priority !== "ALL") {
      filtered = filtered.filter((t) => t.priority === priority);
    }

    if (clientId && clientId !== "ALL") {
      const ids = String(clientId).split(",").map((s) => s.trim()).filter(Boolean);
      filtered = filtered.filter((t) => ids.includes(t.clientId));
    }

    if (moduleId && moduleId !== "ALL") {
      const ids = String(moduleId).split(",").map((s) => s.trim()).filter(Boolean);
      filtered = filtered.filter((t) => t.moduleId && ids.includes(t.moduleId));
    }

    if (assigneeId && assigneeId !== "ALL") {
      if (assigneeId === "UNASSIGNED") {
        filtered = filtered.filter((t) => !t.assigneeId);
      } else {
        filtered = filtered.filter((t) => t.assigneeId === String(assigneeId));
      }
    }

    if (issueType && issueType !== "ALL") {
      filtered = filtered.filter((t) => (t.issueType || "TASK") === issueType);
    }

    if (dateFrom) {
      filtered = filtered.filter((t) => t.date >= String(dateFrom));
    }

    if (dateTo) {
      filtered = filtered.filter((t) => t.date <= String(dateTo));
    }

    const tasksWithRelations = filtered.map((task) => ({
      ...task,
      client: clientMap.get(task.clientId) || null,
      module: task.moduleId ? moduleMap.get(task.moduleId) || null : null,
      assignee: task.assigneeId ? userMap.get(task.assigneeId) || null : null,
    }));

    const totalMinutes = tasksWithRelations.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);

    return res.json({
      tasks: tasksWithRelations,
      totalCount: tasksWithRelations.length,
      totalMinutes,
      dailyTotals,
    });
  } catch (err) {
    console.error("Fetch tasks error:", err);
    return res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

router.post("/", optionalAuth, async (req, res) => {
  try {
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
    } = req.body;

    if (!title || !clientId || !date) {
      return res.status(400).json({ error: "Title, Client, and Date are required" });
    }

    const existingTasks = await Task.find({}, { taskKey: 1 });
    let nextNum = 1;
    existingTasks.forEach((t) => {
      const match = t.taskKey.match(/TSK-(\d+)/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num >= nextNum) nextNum = num + 1;
      }
    });
    const taskKey = `TSK-${String(nextNum).padStart(3, "0")}`;

    let totalMinutes = 0;
    if (startTime && endTime) {
      totalMinutes = calculateMinutesFromTimes(startTime, endTime);
    } else if (typeof manualMinutes === "number") {
      totalMinutes = manualMinutes;
    }

    const newTask = await Task.create({
      taskKey,
      title: String(title).trim(),
      description: description ? String(description).trim() : null,
      date,
      clientId,
      moduleId: moduleId || null,
      assigneeId: assigneeId || req.user?.id || null,
      status: status || "Pending",
      deploy: deploy || null,
      priority: priority || "MEDIUM",
      issueType: issueType || "TASK",
      storyPoints: storyPoints !== undefined && storyPoints !== null && storyPoints !== "" ? Number(storyPoints) : null,
      startTime: startTime || null,
      endTime: endTime || null,
      totalMinutes,
      isTimerRunning: false,
    });

    if (totalMinutes > 0) {
      await TimeLog.create({
        taskId: newTask._id,
        startTime: startTime || "09:00",
        endTime: endTime || null,
        minutes: totalMinutes,
        note: "Initial task creation time entry",
      });
    }

    await Activity.create({
      taskId: newTask._id,
      userId: req.user?.id || null,
      action: "CREATED",
      details: `Created task ${taskKey}`,
    });

    return res.status(201).json({ task: newTask.toJSON() });
  } catch (err) {
    console.error("Create task error:", err);
    return res.status(500).json({ error: "Failed to create task" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });

    const [client, mod, assignee, taskTimeLogs, taskComments, taskActivities, allUsers] =
      await Promise.all([
        Client.findById(task.clientId),
        task.moduleId ? Module.findById(task.moduleId) : null,
        task.assigneeId ? User.findById(task.assigneeId) : null,
        TimeLog.find({ taskId: task._id }).sort({ createdAt: -1 }),
        Comment.find({ taskId: task._id }).sort({ createdAt: -1 }),
        Activity.find({ taskId: task._id }).sort({ createdAt: -1 }),
        User.find(),
      ]);

    const userMap = new Map(allUsers.map((u) => [u._id.toString(), u.toJSON()]));

    const enrichedComments = taskComments.map((c) => {
      const cj = c.toJSON();
      const u = userMap.get(cj.userId);
      return {
        ...cj,
        userName: u?.name || "Unknown User",
        userEmail: u?.email || "",
        userAvatar: u?.avatarUrl || null,
      };
    });

    const enrichedActivities = taskActivities.map((a) => {
      const aj = a.toJSON();
      const u = aj.userId ? userMap.get(aj.userId) : null;
      return {
        ...aj,
        userName: u?.name || "System",
      };
    });

    return res.json({
      task: {
        ...task.toJSON(),
        client: client ? client.toJSON() : null,
        module: mod ? mod.toJSON() : null,
        assignee: assignee ? assignee.toJSON() : null,
        timeLogs: taskTimeLogs.map((l) => l.toJSON()),
        comments: enrichedComments,
        activities: enrichedActivities,
      },
    });
  } catch (err) {
    console.error("Get task detail error:", err);
    return res.status(500).json({ error: "Failed to fetch task details" });
  }
});

router.put("/:id", optionalAuth, async (req, res) => {
  try {
    const existing = await Task.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Task not found" });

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
      totalMinutes,
    } = req.body;

    let computedTotalMinutes = existing.totalMinutes;
    if (totalMinutes !== undefined) {
      computedTotalMinutes = totalMinutes;
    } else if (startTime !== undefined && endTime !== undefined && startTime && endTime) {
      computedTotalMinutes = calculateMinutesFromTimes(startTime, endTime);
    }

    const updated = await Task.findByIdAndUpdate(
      req.params.id,
      {
        ...(title !== undefined && { title: String(title).trim() }),
        ...(description !== undefined && { description: description ? String(description).trim() : null }),
        ...(date !== undefined && { date }),
        ...(clientId !== undefined && { clientId }),
        ...(moduleId !== undefined && { moduleId: moduleId || null }),
        ...(assigneeId !== undefined && { assigneeId: assigneeId || null }),
        ...(status !== undefined && { status }),
        ...(deploy !== undefined && { deploy: deploy || null }),
        ...(priority !== undefined && { priority }),
        ...(issueType !== undefined && { issueType }),
        ...(storyPoints !== undefined && {
          storyPoints: storyPoints !== null && storyPoints !== "" ? Number(storyPoints) : null,
        }),
        ...(startTime !== undefined && { startTime }),
        ...(endTime !== undefined && { endTime }),
        totalMinutes: computedTotalMinutes,
      },
      { new: true }
    );

    if (status && status !== existing.status) {
      await Activity.create({
        taskId: existing._id,
        userId: req.user?.id || null,
        action: "STATUS_CHANGE",
        details: `Changed status from ${existing.status} to ${status}`,
      });
    }

    if (deploy !== undefined && deploy !== existing.deploy) {
      await Activity.create({
        taskId: existing._id,
        userId: req.user?.id || null,
        action: "DEPLOY_CHANGE",
        details: `Changed deploy status from ${existing.deploy || "None"} to ${deploy || "None"}`,
      });
    }

    return res.json({ task: updated.toJSON() });
  } catch (err) {
    console.error("Update task error:", err);
    return res.status(500).json({ error: "Failed to update task" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Task.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Task not found" });

    await Promise.all([
      TimeLog.deleteMany({ taskId: req.params.id }),
      Comment.deleteMany({ taskId: req.params.id }),
      Activity.deleteMany({ taskId: req.params.id }),
    ]);

    return res.json({ success: true, task: deleted.toJSON() });
  } catch (err) {
    console.error("Delete task error:", err);
    return res.status(500).json({ error: "Failed to delete task" });
  }
});

router.post("/:id/comments", optionalAuth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: "Comment text is required" });
    }
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const newComment = await Comment.create({
      taskId: req.params.id,
      userId: req.user.id,
      text: String(text).trim(),
    });

    await Activity.create({
      taskId: req.params.id,
      userId: req.user.id,
      action: "COMMENT_ADDED",
      details: "Added a comment",
    });

    return res.status(201).json({
      comment: {
        ...newComment.toJSON(),
        userName: req.user.name,
        userEmail: req.user.email,
        userAvatar: req.user.avatarUrl || null,
      },
    });
  } catch (err) {
    console.error("Add comment error:", err);
    return res.status(500).json({ error: "Failed to add comment" });
  }
});

router.post("/:id/timelogs", optionalAuth, async (req, res) => {
  try {
    const { startTime, endTime, minutes: manualMinutes, note } = req.body;
    let minutes = 0;
    if (startTime && endTime) {
      minutes = calculateMinutesFromTimes(startTime, endTime);
    } else if (typeof manualMinutes === "number" && manualMinutes > 0) {
      minutes = manualMinutes;
    }

    if (minutes <= 0) {
      return res.status(400).json({ error: "Valid duration or start/end times required" });
    }

    const newLog = await TimeLog.create({
      taskId: req.params.id,
      startTime: startTime || "09:00",
      endTime: endTime || null,
      minutes,
      note: note ? String(note).trim() : null,
    });

    const allLogs = await TimeLog.find({ taskId: req.params.id });
    const totalMinutes = allLogs.reduce((sum, l) => sum + (l.minutes || 0), 0);

    await Task.findByIdAndUpdate(req.params.id, { totalMinutes });
    await Activity.create({
      taskId: req.params.id,
      userId: req.user?.id || null,
      action: "TIME_LOGGED",
      details: `Logged ${minutes}m`,
    });

    return res.status(201).json({ timeLog: newLog.toJSON(), totalMinutes });
  } catch (err) {
    console.error("Add timelog error:", err);
    return res.status(500).json({ error: "Failed to add time log" });
  }
});

module.exports = router;
