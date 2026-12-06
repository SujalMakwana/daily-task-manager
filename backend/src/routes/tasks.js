const express = require("express");
const Task = require("../models/Task");
const Client = require("../models/Client");
const Module = require("../models/Module");
const Project = require("../models/Project");
const ProjectClient = require("../models/ProjectClient");
const ProjectClientModule = require("../models/ProjectClientModule");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const Department = require("../models/Department");
const { getAllAccounts, findAccountById, getTeamMemberIds } = require("../utils/accounts");
const { logAudit, createNotification } = require("../utils/audit");
const { TASK_STATUS_LIST } = require("../config/constants");
const TimeLog = require("../models/TimeLog");
const Comment = require("../models/Comment");
const Activity = require("../models/Activity");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function calculateMinutesFromTimes(startTime, endTime) {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = String(startTime).split(":").map(Number);
  const [eh, em] = String(endTime).split(":").map(Number);
  if ([sh, sm, eh, em].some(isNaN)) return 0;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff >= 0 ? diff : diff + 24 * 60;
}

// Validate Project -> ProjectClient -> ProjectClientModule -> Employee relationships
async function validateTaskProjectRelations({ projectId, clientId, moduleId, targetAssignee, userRole }) {
  let projectClientId = null;
  let projectClientModuleId = null;

  if (!projectId) {
    if (moduleId) {
      return { errorStatus: 400, error: "Please select a project before selecting a module" };
    }
    return { projectClientId: null, projectClientModuleId: null };
  }

  const proj = await Project.findById(projectId);
  if (!proj) {
    return { errorStatus: 404, error: "Selected project not found" };
  }

  if (clientId) {
    const pc = await ProjectClient.findOne({ projectId, clientId, isActive: true });
    if (!pc) {
      return { errorStatus: 400, error: "Selected client is not assigned to the selected project" };
    }
    projectClientId = pc._id;
  } else {
    const activeClientsCount = await ProjectClient.countDocuments({ projectId, isActive: true });
    if (activeClientsCount > 0) {
      return { errorStatus: 400, error: "Please select a client assigned to this project" };
    }
  }

  if (moduleId) {
    if (!clientId) {
      return { errorStatus: 400, error: "Please select a client before selecting a module" };
    }
    const mod = await Module.findById(moduleId);
    if (!mod) {
      return { errorStatus: 404, error: "Selected module not found" };
    }
    const belongsToClient =
      mod.clientId?.toString() === String(clientId) ||
      (mod.clientIds || []).some((id) => id.toString() === String(clientId));
    if (!belongsToClient) {
      return { errorStatus: 400, error: "Selected module does not belong to the selected client" };
    }
    const pcm = await ProjectClientModule.findOne({
      projectId,
      clientId,
      clientModuleId: moduleId,
      isActive: true,
    });
    if (!pcm) {
      return {
        errorStatus: 400,
        error: "Selected module is not assigned to this client in the selected project",
      };
    }
    projectClientModuleId = pcm._id;
  }

  if (targetAssignee && userRole !== "ADMIN") {
    const hasProjTeam = Array.isArray(proj.teamMemberIds) && proj.teamMemberIds.length > 0;
    const isManagerOrTeam =
      proj.managerId?.toString() === targetAssignee ||
      (proj.teamMemberIds || []).some((id) => id.toString() === targetAssignee);
    const hasEmpAssignment = await EmployeeAssignment.exists({
      projectId,
      employeeId: targetAssignee,
      status: "ACTIVE",
    });

    if (hasProjTeam && !isManagerOrTeam && !hasEmpAssignment) {
      return { errorStatus: 400, error: "Selected employee is not assigned to this project" };
    }
  }

  return { projectClientId, projectClientModuleId };
}

router.get("/", requireAuth, async (req, res) => {
  try {
    const {
      search,
      status,
      deploy,
      priority,
      clientId,
      projectId,
      moduleId,
      departmentId,
      assigneeId,
      issueType,
      dateFrom,
      dateTo,
      overdue,
      dueDateFilter,
    } = req.query;

    const [allTasks, allClients, allProjects, allModules, allDepts, allUsers] = await Promise.all([
      Task.find().sort({ createdAt: -1 }),
      Client.find(),
      Project.find(),
      Module.find(),
      Department.find(),
      getAllAccounts(),
    ]);

    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.toJSON()]));
    const projectMap = new Map(allProjects.map((p) => [p._id.toString(), p.toJSON()]));
    const moduleMap = new Map(allModules.map((m) => [m._id.toString(), m.toJSON()]));
    const deptMap = new Map(allDepts.map((d) => [d._id.toString(), d.toJSON()]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    let allowedUserIds = null;
    if (req.user.role === "EMPLOYEE") {
      allowedUserIds = new Set([req.user.id]);
    } else if (req.user.role === "MANAGER") {
      const teamIds = await getTeamMemberIds(req.user.id);
      allowedUserIds = new Set([req.user.id, ...teamIds]);
    }

    const dailyTotals = {};
    allTasks.forEach((t) => {
      dailyTotals[t.date] = (dailyTotals[t.date] || 0) + (t.totalMinutes || 0);
    });

    let filtered = allTasks.map((t) => t.toJSON());

    if (allowedUserIds) {
      filtered = filtered.filter(
        (t) =>
          (t.assigneeId && allowedUserIds.has(t.assigneeId)) ||
          (t.assignedBy && allowedUserIds.has(t.assignedBy))
      );
    }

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

    if (projectId && projectId !== "ALL") {
      filtered = filtered.filter((t) => t.projectId === String(projectId));
    }

    if (departmentId && departmentId !== "ALL") {
      filtered = filtered.filter((t) => t.departmentId === String(departmentId));
    }

    if (overdue === "true") {
      const today = new Date().toISOString().split("T")[0];
      filtered = filtered.filter(
        (t) => t.dueDate && t.dueDate < today && t.status !== "Completed" && t.status !== "Cancelled"
      );
    }

    if (dueDateFilter && dueDateFilter !== "ALL") {
      const today = new Date().toISOString().split("T")[0];
      if (dueDateFilter === "OVERDUE") {
        filtered = filtered.filter(
          (t) => t.dueDate && t.dueDate < today && t.status !== "Completed" && t.status !== "Cancelled"
        );
      } else if (dueDateFilter === "TODAY") {
        filtered = filtered.filter((t) => t.dueDate === today);
      } else if (dueDateFilter === "UPCOMING") {
        filtered = filtered.filter((t) => t.dueDate && t.dueDate >= today);
      } else if (dueDateFilter === "NO_DUE_DATE") {
        filtered = filtered.filter((t) => !t.dueDate);
      }
    }

    const tasksWithRelations = filtered.map((task) => ({
      ...task,
      client: task.clientId ? clientMap.get(task.clientId) || null : null,
      project: task.projectId ? projectMap.get(task.projectId) || null : null,
      module: task.moduleId ? moduleMap.get(task.moduleId) || null : null,
      department: task.departmentId ? deptMap.get(task.departmentId) || null : null,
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

router.post("/", requireAuth, async (req, res) => {
  try {
    const {
      title,
      description,
      date,
      startDate,
      dueDate,
      clientId,
      projectId,
      moduleId,
      departmentId,
      assigneeId,
      status,
      deploy,
      priority,
      issueType,
      storyPoints,
      estimatedHours,
      actualHours,
      completionPercentage,
      employeeRemarks,
      managerComments,
      attachments,
      startTime,
      endTime,
      totalMinutes: manualMinutes,
    } = req.body;

    if (!title || !date || (!projectId && !clientId)) {
      return res.status(400).json({ error: "Title, Date, and Project (or Client) are required" });
    }

    const initialStatus = status && TASK_STATUS_LIST.includes(status) ? status : "Pending";
    const targetAssignee =
      req.user.role === "EMPLOYEE" ? req.user.id : assigneeId || req.user.id;

    const relValidation = await validateTaskProjectRelations({
      projectId,
      clientId,
      moduleId,
      targetAssignee,
      userRole: req.user.role,
    });
    if (relValidation.error) {
      return res.status(relValidation.errorStatus).json({ error: relValidation.error });
    }

    const duplicate = await Task.findOne({
      title: String(title).trim(),
      date,
      assigneeId: targetAssignee,
      ...(projectId ? { projectId } : {}),
    });
    if (duplicate) {
      return res.status(409).json({
        error: `A task with title "${String(title).trim()}" already exists for this employee on ${date}`,
      });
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
    } else if (typeof actualHours === "number" && actualHours > 0) {
      totalMinutes = Math.round(actualHours * 60);
    }

    const newTask = await Task.create({
      taskKey,
      title: String(title).trim(),
      description: description ? String(description).trim() : null,
      date,
      startDate: startDate || date,
      dueDate: dueDate || null,
      completedAt: initialStatus === "Completed" ? new Date() : null,
      clientId: clientId || null,
      projectId: projectId || null,
      projectClientId: relValidation.projectClientId,
      moduleId: moduleId || null,
      projectClientModuleId: relValidation.projectClientModuleId,
      departmentId: departmentId || null,
      assigneeId: targetAssignee,
      assignedBy: req.user.id,
      status: initialStatus,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: initialStatus,
          changedBy: req.user.id,
          changedByName: req.user.name,
          changedAt: new Date(),
        },
      ],
      deploy: deploy || null,
      priority: priority || "MEDIUM",
      issueType: issueType || "TASK",
      storyPoints: storyPoints !== undefined && storyPoints !== null && storyPoints !== "" ? Number(storyPoints) : null,
      estimatedHours: Number(estimatedHours) || 0,
      actualHours: Number(actualHours) || Number((totalMinutes / 60).toFixed(2)),
      completionPercentage:
        initialStatus === "Completed"
          ? 100
          : Math.min(100, Math.max(0, Number(completionPercentage) || 0)),
      employeeRemarks: employeeRemarks ? String(employeeRemarks).trim() : null,
      managerComments:
        req.user.role !== "EMPLOYEE" && managerComments ? String(managerComments).trim() : null,
      attachments: Array.isArray(attachments) ? attachments : [],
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

    await logAudit({
      actor: req.user,
      action: "TASK_CREATED",
      entityType: "Task",
      entityId: newTask._id,
      details: `Created ${taskKey}: ${newTask.title}`,
    });

    if (targetAssignee && targetAssignee !== req.user.id) {
      await createNotification({
        userId: targetAssignee,
        type: "TASK_ASSIGNED",
        title: `New Task Assigned: ${taskKey}`,
        message: `${req.user.name} assigned "${newTask.title}" to you.`,
        link: "/tasks",
      });
    }

    return res.status(201).json({ task: newTask.toJSON() });
  } catch (err) {
    console.error("Create task error:", err);
    return res.status(500).json({ error: "Failed to create task" });
  }
});

router.get("/:id", requireAuth, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ error: "Task not found" });

    const [client, mod, assigneeAccount, taskTimeLogs, taskComments, taskActivities, allUsers] =
      await Promise.all([
        Client.findById(task.clientId),
        task.moduleId ? Module.findById(task.moduleId) : null,
        task.assigneeId ? findAccountById(task.assigneeId) : null,
        TimeLog.find({ taskId: task._id }).sort({ createdAt: -1 }),
        Comment.find({ taskId: task._id }).sort({ createdAt: -1 }),
        Activity.find({ taskId: task._id }).sort({ createdAt: -1 }),
        getAllAccounts(),
      ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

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
        assignee: assigneeAccount ? assigneeAccount.json : null,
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

router.put("/:id", requireAuth, async (req, res) => {
  try {
    const existing = await Task.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Task not found" });

    const {
      title,
      description,
      date,
      startDate,
      dueDate,
      clientId,
      projectId,
      moduleId,
      departmentId,
      assigneeId,
      status,
      deploy,
      priority,
      issueType,
      storyPoints,
      estimatedHours,
      actualHours,
      completionPercentage,
      employeeRemarks,
      managerComments,
      attachments,
      startTime,
      endTime,
      totalMinutes,
    } = req.body;

    if (
      req.user.role === "EMPLOYEE" &&
      existing.assigneeId?.toString() !== req.user.id &&
      existing.assignedBy?.toString() !== req.user.id
    ) {
      return res.status(403).json({ error: "Forbidden: You can only update your own tasks" });
    }

    if (status !== undefined && !TASK_STATUS_LIST.includes(status)) {
      return res.status(400).json({ error: "Invalid task status" });
    }
    if (status !== undefined && existing.status === "Cancelled" && status === "Completed") {
      return res.status(400).json({
        error: "Cannot move a Cancelled task directly to Completed. Reopen it to Pending or In Progress first.",
      });
    }
    if (status === "Cancelled" && req.user.role === "EMPLOYEE" && existing.assignedBy?.toString() !== req.user.id) {
      return res.status(403).json({ error: "Only Managers, Admins, or the task creator can cancel a task" });
    }

    let computedTotalMinutes = existing.totalMinutes;
    if (totalMinutes !== undefined) {
      computedTotalMinutes = totalMinutes;
    } else if (actualHours !== undefined && Number(actualHours) !== existing.actualHours) {
      computedTotalMinutes = Math.round(Number(actualHours) * 60);
    } else if (startTime !== undefined && endTime !== undefined && startTime && endTime) {
      computedTotalMinutes = calculateMinutesFromTimes(startTime, endTime);
    }

    const nextProjectId = projectId !== undefined ? projectId : existing.projectId?.toString();
    const nextClientId = clientId !== undefined ? clientId : existing.clientId?.toString();
    const nextModuleId = moduleId !== undefined ? moduleId : existing.moduleId?.toString();
    const nextAssigneeId =
      assigneeId !== undefined && req.user.role !== "EMPLOYEE"
        ? assigneeId || null
        : existing.assigneeId?.toString() || null;

    const relValidation = await validateTaskProjectRelations({
      projectId: nextProjectId,
      clientId: nextClientId,
      moduleId: nextModuleId,
      targetAssignee: nextAssigneeId,
      userRole: req.user.role,
    });
    if (relValidation.error) {
      return res.status(relValidation.errorStatus).json({ error: relValidation.error });
    }

    const statusChanged = status !== undefined && status !== existing.status;
    const nextCompletedAt = statusChanged
      ? status === "Completed"
        ? new Date()
        : null
      : existing.completedAt;

    const updatePayload = {
      ...(title !== undefined && { title: String(title).trim() }),
      ...(description !== undefined && { description: description ? String(description).trim() : null }),
      ...(date !== undefined && { date }),
      ...(startDate !== undefined && { startDate: startDate || null }),
      ...(dueDate !== undefined && { dueDate: dueDate || null }),
      ...(clientId !== undefined && { clientId: clientId || null }),
      ...(projectId !== undefined && { projectId: projectId || null }),
      ...(moduleId !== undefined && { moduleId: moduleId || null }),
      ...((projectId !== undefined || clientId !== undefined || moduleId !== undefined) && {
        projectClientId: relValidation.projectClientId,
        projectClientModuleId: relValidation.projectClientModuleId,
      }),
      ...(departmentId !== undefined && { departmentId: departmentId || null }),
      ...(assigneeId !== undefined && req.user.role !== "EMPLOYEE" && { assigneeId: assigneeId || null }),
      ...(status !== undefined && { status }),
      completedAt: nextCompletedAt,
      ...(deploy !== undefined && { deploy: deploy || null }),
      ...(priority !== undefined && { priority }),
      ...(issueType !== undefined && { issueType }),
      ...(storyPoints !== undefined && {
        storyPoints: storyPoints !== null && storyPoints !== "" ? Number(storyPoints) : null,
      }),
      ...(estimatedHours !== undefined && { estimatedHours: Math.max(0, Number(estimatedHours) || 0) }),
      ...(actualHours !== undefined
        ? { actualHours: Math.max(0, Number(actualHours) || 0) }
        : totalMinutes !== undefined
        ? { actualHours: Number((computedTotalMinutes / 60).toFixed(2)) }
        : {}),
      ...(completionPercentage !== undefined
        ? { completionPercentage: Math.min(100, Math.max(0, Number(completionPercentage) || 0)) }
        : status === "Completed"
        ? { completionPercentage: 100 }
        : {}),
      ...(employeeRemarks !== undefined && {
        employeeRemarks: employeeRemarks ? String(employeeRemarks).trim() : null,
      }),
      ...(managerComments !== undefined && req.user.role !== "EMPLOYEE" && {
        managerComments: managerComments ? String(managerComments).trim() : null,
      }),
      ...(Array.isArray(attachments) && { attachments }),
      ...(startTime !== undefined && { startTime }),
      ...(endTime !== undefined && { endTime }),
      totalMinutes: computedTotalMinutes,
    };

    const updated = await Task.findByIdAndUpdate(
      req.params.id,
      statusChanged
        ? {
            ...updatePayload,
            $push: {
              statusHistory: {
                fromStatus: existing.status,
                toStatus: status,
                changedBy: req.user.id,
                changedByName: req.user.name,
                changedAt: new Date(),
              },
            },
          }
        : updatePayload,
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

    if (assigneeId && assigneeId !== existing.assigneeId?.toString() && assigneeId !== req.user.id) {
      await Activity.create({
        taskId: existing._id,
        userId: req.user.id,
        action: "REASSIGNED",
        details: `Reassigned task ${existing.taskKey}`,
      });
      await createNotification({
        userId: assigneeId,
        type: "TASK_ASSIGNED",
        title: `Task Assigned: ${existing.taskKey}`,
        message: `${req.user.name} assigned "${updated.title}" to you.`,
        link: "/tasks",
      });
    }

    if (managerComments && managerComments !== existing.managerComments && existing.assigneeId) {
      await createNotification({
        userId: existing.assigneeId,
        type: "MANAGER_COMMENT",
        title: `Manager Feedback on ${existing.taskKey}`,
        message: managerComments.slice(0, 120),
        link: "/tasks",
      });
    }

    await logAudit({
      actor: req.user,
      action: "TASK_UPDATED",
      entityType: "Task",
      entityId: existing._id,
      details: `Updated ${existing.taskKey}`,
    });

    return res.json({ task: updated.toJSON() });
  } catch (err) {
    console.error("Update task error:", err);
    return res.status(500).json({ error: "Failed to update task" });
  }
});

router.delete("/:id", requireAuth, async (req, res) => {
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

router.post("/:id/comments", requireAuth, async (req, res) => {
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

router.post("/:id/timelogs", requireAuth, async (req, res) => {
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
