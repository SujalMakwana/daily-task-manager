const express = require("express");
const Project = require("../models/Project");
const ProjectClient = require("../models/ProjectClient");
const ProjectClientModule = require("../models/ProjectClientModule");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const Module = require("../models/Module");
const Task = require("../models/Task");
const Client = require("../models/Client");
const { getAllAccounts } = require("../utils/accounts");
const { logAudit } = require("../utils/audit");
const {
  PROJECT_STATUS_LIST,
  TASK_PRIORITY_LIST,
  isDoneStatus,
  isInProgressStatus,
} = require("../config/constants");
const { requireAuth, requireAdmin, requireManagerOrAdmin } = require("../middleware/auth");

const router = express.Router();

// Helper to validate and sync ProjectClient + ProjectClientModule safely
async function syncProjectClientAssignments(projectId, clientAssignments) {
  if (!Array.isArray(clientAssignments)) return;

  // Validate all clients and modules before mutating
  const validated = [];
  const seenClients = new Set();
  for (const item of clientAssignments) {
    const cid = String(item?.clientId || "").trim();
    if (!cid || seenClients.has(cid)) continue;
    seenClients.add(cid);

    const clientDoc = await Client.findById(cid);
    if (!clientDoc) {
      throw new Error(`Client not found: ${cid}`);
    }

    const rawModIds = Array.isArray(item.moduleIds) ? item.moduleIds : [];
    const uniqueModIds = [...new Set(rawModIds.map(String).filter(Boolean))];
    const resolvedModIds = [];

    for (const mid of uniqueModIds) {
      const modDoc = await Module.findById(mid);
      if (!modDoc) {
        throw new Error(`Module not found: ${mid}`);
      }
      const assignedIds = new Set([
        ...(Array.isArray(modDoc.clientIds) ? modDoc.clientIds.map((id) => id.toString()) : []),
        ...(modDoc.clientId ? [modDoc.clientId.toString()] : []),
      ]);
      if (!assignedIds.has(cid)) {
        assignedIds.add(cid);
        modDoc.clientIds = [...assignedIds];
        if (!modDoc.clientId) modDoc.clientId = cid;
        await modDoc.save();
      }
      resolvedModIds.push(modDoc._id.toString());
    }
    validated.push({ clientId: cid, moduleIds: [...new Set(resolvedModIds)] });
  }

  const existingPCs = await ProjectClient.find({ projectId });
  const existingPCMap = new Map(existingPCs.map((pc) => [pc.clientId.toString(), pc]));
  const desiredClientIds = new Set(validated.map((v) => v.clientId));

  // Deactivate/remove ProjectClients that were unselected (preserving historical tasks/assignments)
  for (const pc of existingPCs) {
    const cid = pc.clientId.toString();
    if (!desiredClientIds.has(cid)) {
      const hasTasksOrAssignments =
        (await Task.countDocuments({ projectId, clientId: cid })) > 0 ||
        (await EmployeeAssignment.countDocuments({ projectClientId: pc._id })) > 0;

      if (hasTasksOrAssignments) {
        pc.isActive = false;
        await pc.save();
        await ProjectClientModule.updateMany({ projectClientId: pc._id }, { isActive: false });
      } else {
        await ProjectClientModule.deleteMany({ projectClientId: pc._id });
        await ProjectClient.deleteOne({ _id: pc._id });
      }
    }
  }

  // Upsert desired ProjectClients & ProjectClientModules
  for (const { clientId, moduleIds } of validated) {
    let pc = existingPCMap.get(clientId);
    if (!pc) {
      pc = await ProjectClient.create({ projectId, clientId, isActive: true });
    } else if (!pc.isActive) {
      pc.isActive = true;
      await pc.save();
    }

    const existingPCMs = await ProjectClientModule.find({ projectClientId: pc._id });
    const existingPCMMap = new Map(existingPCMs.map((pcm) => [pcm.clientModuleId.toString(), pcm]));
    const desiredModSet = new Set(moduleIds);

    for (const pcm of existingPCMs) {
      const mid = pcm.clientModuleId.toString();
      if (!desiredModSet.has(mid)) {
        const hasRefs =
          (await Task.countDocuments({ projectId, clientId, moduleId: mid })) > 0 ||
          (await EmployeeAssignment.countDocuments({ projectClientModuleId: pcm._id })) > 0;
        if (hasRefs) {
          pcm.isActive = false;
          await pcm.save();
        } else {
          await ProjectClientModule.deleteOne({ _id: pcm._id });
        }
      }
    }

    for (const mid of moduleIds) {
      const existingPcm = existingPCMMap.get(mid);
      if (!existingPcm) {
        await ProjectClientModule.create({
          projectClientId: pc._id,
          projectId,
          clientId,
          clientModuleId: mid,
          isActive: true,
        });
      } else if (!existingPcm.isActive) {
        existingPcm.isActive = true;
        await existingPcm.save();
      }
    }
  }
}

// List projects (role-scoped with multi-client & module counts)
router.get("/", requireAuth, async (req, res) => {
  try {
    const [projects, allPCs, allPCMs, allAssignments, allTasks, allClients, allModules, accounts] =
      await Promise.all([
        Project.find().sort({ createdAt: -1 }),
        ProjectClient.find({ isActive: true }),
        ProjectClientModule.find({ isActive: true }),
        EmployeeAssignment.find({ status: "ACTIVE" }),
        Task.find(),
        Client.find(),
        Module.find(),
        getAllAccounts(),
      ]);

    const userMap = new Map(accounts.map((a) => [a.id, a]));
    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.toJSON()]));
    const moduleMap = new Map(allModules.map((m) => [m._id.toString(), m.toJSON()]));
    const today = new Date().toISOString().split("T")[0];

    const assignedProjectIdsForUser = new Set(
      allAssignments
        .filter((a) => a.employeeId.toString() === req.user.id)
        .map((a) => a.projectId.toString())
    );

    let visibleProjects = projects;
    if (req.user.role === "MANAGER") {
      visibleProjects = projects.filter(
        (p) =>
          p.managerId?.toString() === req.user.id ||
          (p.teamMemberIds || []).some((id) => id.toString() === req.user.id) ||
          assignedProjectIdsForUser.has(p._id.toString())
      );
    } else if (req.user.role === "EMPLOYEE") {
      visibleProjects = projects.filter(
        (p) =>
          (p.teamMemberIds || []).some((id) => id.toString() === req.user.id) ||
          assignedProjectIdsForUser.has(p._id.toString())
      );
    }

    const enriched = visibleProjects.map((p) => {
      const pj = p.toJSON();
      const projectTasks = allTasks.filter((t) => t.projectId?.toString() === pj.id);
      const projPCs = allPCs.filter((pc) => pc.projectId.toString() === pj.id);
      const projPCMs = allPCMs.filter((pcm) => pcm.projectId.toString() === pj.id);

      const clientAssignments = projPCs.map((pc) => {
        const cid = pc.clientId.toString();
        const cObj = clientMap.get(cid);
        const modIds = projPCMs
          .filter((pcm) => pcm.projectClientId.toString() === pc._id.toString())
          .map((pcm) => pcm.clientModuleId.toString());
        return {
          projectClientId: pc._id.toString(),
          clientId: cid,
          client: cObj || null,
          moduleIds: modIds,
          modules: modIds.map((mid) => moduleMap.get(mid)).filter(Boolean),
        };
      });

      const totalTasks = projectTasks.length;
      const completedTasks = projectTasks.filter((t) => isDoneStatus(t.status)).length;
      const pendingTasks = projectTasks.filter((t) => t.status === "Pending").length;
      const inProgressTasks = projectTasks.filter((t) => isInProgressStatus(t.status)).length;
      const overdueTasks = projectTasks.filter(
        (t) =>
          t.dueDate &&
          t.dueDate < today &&
          !isDoneStatus(t.status) &&
          t.status !== "Cancelled"
      ).length;
      const overallProgress =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      const clientNames = clientAssignments.map((ca) => ca.client?.name).filter(Boolean);

      return {
        ...pj,
        clients: clientAssignments,
        clientName: clientNames.join(", ") || null,
        manager: pj.managerId ? userMap.get(pj.managerId) || null : null,
        teamMembers: (pj.teamMemberIds || []).map((id) => userMap.get(id)).filter(Boolean),
        clientCount: clientAssignments.length,
        moduleCount: projPCMs.length,
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        overdueTasks,
        overallProgress,
      };
    });

    return res.json({ projects: enriched });
  } catch (err) {
    console.error("Get projects error:", err);
    return res.status(500).json({ error: "Failed to fetch projects" });
  }
});

// Get single project details with Project -> Clients -> Modules hierarchy
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const pj = project.toJSON();
    const [projPCs, projPCMs, projAssignments, projectTasks, allClients, allModules, accounts] =
      await Promise.all([
        ProjectClient.find({ projectId: project._id, isActive: true }),
        ProjectClientModule.find({ projectId: project._id, isActive: true }),
        EmployeeAssignment.find({ projectId: project._id, status: "ACTIVE" }),
        Task.find({ projectId: project._id }).sort({ createdAt: -1 }),
        Client.find(),
        Module.find(),
        getAllAccounts(),
      ]);

    const userMap = new Map(accounts.map((a) => [a.id, a]));
    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.toJSON()]));
    const moduleMap = new Map(allModules.map((m) => [m._id.toString(), m.toJSON()]));

    const isAssignedViaModule = projAssignments.some((a) => a.employeeId.toString() === req.user.id);
    if (
      req.user.role === "EMPLOYEE" &&
      !(pj.teamMemberIds || []).includes(req.user.id) &&
      !isAssignedViaModule
    ) {
      return res.status(403).json({ error: "Forbidden: You are not assigned to this project" });
    }
    if (
      req.user.role === "MANAGER" &&
      pj.managerId !== req.user.id &&
      !(pj.teamMemberIds || []).includes(req.user.id) &&
      !isAssignedViaModule
    ) {
      return res.status(403).json({ error: "Forbidden: You are not assigned to this project" });
    }

    const today = new Date().toISOString().split("T")[0];

    const hierarchicalClients = projPCs.map((pc) => {
      const pcId = pc._id.toString();
      const cid = pc.clientId.toString();
      const clientObj = clientMap.get(cid);
      const pcms = projPCMs.filter((pcm) => pcm.projectClientId.toString() === pcId);

      const modulesWithStats = pcms.map((pcm) => {
        const pcmId = pcm._id.toString();
        const mid = pcm.clientModuleId.toString();
        const modObj = moduleMap.get(mid);
        const mTasks = projectTasks.filter(
          (t) => t.clientId?.toString() === cid && t.moduleId?.toString() === mid
        );
        const completedTasks = mTasks.filter((t) => isDoneStatus(t.status)).length;
        const pendingTasks = mTasks.filter((t) => t.status === "Pending").length;
        const inProgressTasks = mTasks.filter((t) => isInProgressStatus(t.status)).length;
        const overdueTasks = mTasks.filter(
          (t) => t.dueDate && t.dueDate < today && !isDoneStatus(t.status) && t.status !== "Cancelled"
        ).length;
        const assignedEmployees = projAssignments
          .filter((a) => a.projectClientModuleId.toString() === pcmId)
          .map((a) => userMap.get(a.employeeId.toString()))
          .filter(Boolean);

        return {
          ...(modObj || { id: mid, name: "Module" }),
          projectClientModuleId: pcmId,
          assignedEmployees,
          totalTasks: mTasks.length,
          completedTasks,
          pendingTasks,
          inProgressTasks,
          overdueTasks,
          progress: mTasks.length > 0 ? Math.round((completedTasks / mTasks.length) * 100) : 0,
        };
      });

      return {
        projectClientId: pcId,
        clientId: cid,
        ...(clientObj || { id: cid, name: "Client" }),
        modules: modulesWithStats,
      };
    });

    const totalTasks = projectTasks.length;
    const completedTasks = projectTasks.filter((t) => isDoneStatus(t.status)).length;
    const pendingTasks = projectTasks.filter((t) => t.status === "Pending").length;
    const inProgressTasks = projectTasks.filter((t) => isInProgressStatus(t.status)).length;
    const onHoldTasks = projectTasks.filter((t) => t.status === "On Hold").length;
    const overdueTasks = projectTasks.filter(
      (t) => t.dueDate && t.dueDate < today && !isDoneStatus(t.status) && t.status !== "Cancelled"
    ).length;

    const tasksWithRelations = projectTasks.map((t) => {
      const tj = t.toJSON();
      return {
        ...tj,
        client: tj.clientId ? clientMap.get(tj.clientId) || null : null,
        module: tj.moduleId ? moduleMap.get(tj.moduleId) || null : null,
        assignee: tj.assigneeId ? userMap.get(tj.assigneeId) || null : null,
      };
    });

    return res.json({
      project: {
        ...pj,
        manager: pj.managerId ? userMap.get(pj.managerId) || null : null,
        teamMembers: (pj.teamMemberIds || []).map((id) => userMap.get(id)).filter(Boolean),
      },
      clients: hierarchicalClients,
      tasks: tasksWithRelations,
      overview: {
        totalTasks,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        onHoldTasks,
        overdueTasks,
        overallProgress: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      },
    });
  } catch (err) {
    console.error("Get project details error:", err);
    return res.status(500).json({ error: "Failed to fetch project details" });
  }
});

// Helper to check if a user can access a project
async function canUserAccessProject(project, user) {
  if (user.role === "ADMIN") return true;
  if (user.role === "MANAGER" && project.managerId?.toString() === user.id) return true;
  if ((project.teamMemberIds || []).some((id) => id.toString() === user.id)) return true;
  const hasAssignment = await EmployeeAssignment.exists({
    projectId: project._id,
    employeeId: user.id,
    status: "ACTIVE",
  });
  return Boolean(hasAssignment);
}

// Dependent Dropdown Step 2: Get clients assigned to a project
router.get("/:id/clients", requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const allowed = await canUserAccessProject(project, req.user);
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden: You are not assigned to this project" });
    }

    const pcs = await ProjectClient.find({ projectId: req.params.id, isActive: true });
    const pcMap = new Map(pcs.map((pc) => [pc.clientId.toString(), pc._id.toString()]));
    let clientIds = pcs.map((pc) => pc.clientId.toString());

    if (req.user.role === "EMPLOYEE") {
      const empAssignments = await EmployeeAssignment.find({
        projectId: req.params.id,
        employeeId: req.user.id,
        status: "ACTIVE",
      });
      if (empAssignments.length > 0) {
        const assignedClientIds = new Set(empAssignments.map((a) => a.clientId.toString()));
        clientIds = clientIds.filter((cid) => assignedClientIds.has(cid));
      }
    }

    const clients = await Client.find({ _id: { $in: clientIds } }).sort({ name: 1 });
    return res.json({
      projectId: req.params.id,
      clients: clients.map((c) => {
        const cj = c.toJSON();
        return {
          ...cj,
          projectClientId: pcMap.get(cj.id) || null,
        };
      }),
    });
  } catch (err) {
    console.error("Get project clients error:", err);
    return res.status(500).json({ error: "Failed to fetch project clients" });
  }
});

// Dependent Dropdown Step 4: Get modules assigned to a specific client within a project
router.get("/:id/clients/:clientId/modules", requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const allowed = await canUserAccessProject(project, req.user);
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden: You are not assigned to this project" });
    }

    const pc = await ProjectClient.findOne({
      projectId: req.params.id,
      clientId: req.params.clientId,
      isActive: true,
    });
    if (!pc) {
      return res.json({
        projectId: req.params.id,
        clientId: req.params.clientId,
        projectClientId: null,
        modules: [],
      });
    }

    const pcms = await ProjectClientModule.find({
      projectId: req.params.id,
      clientId: req.params.clientId,
      isActive: true,
    });
    const pcmMap = new Map(pcms.map((pcm) => [pcm.clientModuleId.toString(), pcm._id.toString()]));
    let moduleIds = pcms.map((pcm) => pcm.clientModuleId.toString());

    if (req.user.role === "EMPLOYEE") {
      const empAssignments = await EmployeeAssignment.find({
        projectId: req.params.id,
        clientId: req.params.clientId,
        employeeId: req.user.id,
        status: "ACTIVE",
      });
      if (empAssignments.length > 0) {
        const assignedModIds = new Set(empAssignments.map((a) => a.clientModuleId.toString()));
        moduleIds = moduleIds.filter((mid) => assignedModIds.has(mid));
      }
    }

    const mods = await Module.find({ _id: { $in: moduleIds }, isActive: true }).sort({ sortOrder: 1, name: 1 });
    return res.json({
      projectId: req.params.id,
      clientId: req.params.clientId,
      projectClientId: pc._id.toString(),
      modules: mods.map((m) => {
        const mj = m.toJSON();
        return {
          ...mj,
          projectClientModuleId: pcmMap.get(mj.id) || null,
        };
      }),
    });
  } catch (err) {
    console.error("Get project client modules error:", err);
    return res.status(500).json({ error: "Failed to fetch project client modules" });
  }
});

// Dependent Dropdown Step 5: Get eligible employees for a project (and optionally client/module)
router.get("/:id/employees", requireAuth, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: "Project not found" });

    const allowed = await canUserAccessProject(project, req.user);
    if (!allowed) {
      return res.status(403).json({ error: "Forbidden: You are not assigned to this project" });
    }

    const { clientId, moduleId } = req.query;
    const allAccounts = await getAllAccounts();
    const activeAccounts = allAccounts.filter((a) => a.isActive !== false);
    const accountMap = new Map(activeAccounts.map((a) => [a.id, a]));

    let eligibleIds = null;

    if (clientId && moduleId) {
      const modAssignments = await EmployeeAssignment.find({
        projectId: project._id,
        clientId,
        clientModuleId: moduleId,
        status: "ACTIVE",
      });
      if (modAssignments.length > 0) {
        eligibleIds = new Set(modAssignments.map((a) => a.employeeId.toString()));
        if (project.managerId) eligibleIds.add(project.managerId.toString());
      }
    }

    if (!eligibleIds) {
      const projAssignments = await EmployeeAssignment.find({
        projectId: project._id,
        status: "ACTIVE",
      });
      const teamSet = new Set((project.teamMemberIds || []).map((id) => id.toString()));
      projAssignments.forEach((a) => teamSet.add(a.employeeId.toString()));
      if (project.managerId) teamSet.add(project.managerId.toString());

      if (teamSet.size > 0) {
        eligibleIds = teamSet;
      }
    }

    let employees = eligibleIds
      ? [...eligibleIds].map((id) => accountMap.get(id)).filter(Boolean)
      : activeAccounts;

    if (req.user.role === "EMPLOYEE") {
      employees = employees.filter((e) => e.id === req.user.id);
    }

    return res.json({
      projectId: req.params.id,
      employees,
    });
  } catch (err) {
    console.error("Get project employees error:", err);
    return res.status(500).json({ error: "Failed to fetch project employees" });
  }
});

// Admin creates a project with multiple clients & client-wise modules
router.post("/", requireAuth, requireAdmin, async (req, res) => {
  let createdProject = null;
  try {
    const {
      projectKey: customKey,
      name,
      description,
      clientAssignments,
      managerId,
      teamMemberIds,
      startDate,
      deadline,
      priority,
      status,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Project name is required" });
    }
    if (status && !PROJECT_STATUS_LIST.includes(status)) {
      return res.status(400).json({ error: "Invalid project status" });
    }
    if (priority && !TASK_PRIORITY_LIST.includes(priority)) {
      return res.status(400).json({ error: "Invalid project priority" });
    }
    if (startDate && deadline && deadline < startDate) {
      return res.status(400).json({ error: "Deadline cannot be earlier than start date" });
    }

    let projectKey = customKey ? String(customKey).trim().toUpperCase() : "";
    if (!projectKey) {
      const existing = await Project.find({}, { projectKey: 1 });
      let nextNum = 1;
      existing.forEach((p) => {
        const m = p.projectKey.match(/PRJ-(\d+)/i);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n >= nextNum) nextNum = n + 1;
        }
      });
      projectKey = `PRJ-${String(nextNum).padStart(3, "0")}`;
    } else {
      const dupKey = await Project.findOne({ projectKey });
      if (dupKey) {
        return res.status(409).json({ error: `Project code ${projectKey} already exists` });
      }
    }

    createdProject = await Project.create({
      projectKey,
      name: String(name).trim(),
      description: String(description || "").trim(),
      managerId: managerId || null,
      teamMemberIds: Array.isArray(teamMemberIds) ? teamMemberIds : [],
      startDate: startDate || null,
      deadline: deadline || null,
      priority: priority || "MEDIUM",
      status: status || "Planning",
      createdBy: req.user.id,
    });

    if (Array.isArray(clientAssignments) && clientAssignments.length > 0) {
      await syncProjectClientAssignments(createdProject._id, clientAssignments);
    }

    await logAudit({
      actor: req.user,
      action: "PROJECT_CREATED",
      entityType: "Project",
      entityId: createdProject._id,
      details: `Created project ${projectKey}: ${createdProject.name}`,
    });

    return res.status(201).json({ project: createdProject.toJSON() });
  } catch (err) {
    if (createdProject) {
      await ProjectClientModule.deleteMany({ projectId: createdProject._id }).catch(() => {});
      await ProjectClient.deleteMany({ projectId: createdProject._id }).catch(() => {});
      await Project.deleteOne({ _id: createdProject._id }).catch(() => {});
    }
    console.error("Create project error:", err);
    return res.status(400).json({ error: err.message || "Failed to create project" });
  }
});

// Admin or assigned Manager updates project & client-module assignments safely
router.put("/:id", requireAuth, requireManagerOrAdmin, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }

    if (req.user.role === "MANAGER" && project.managerId?.toString() !== req.user.id) {
      return res.status(403).json({ error: "Forbidden: You are not the manager of this project" });
    }

    const {
      projectKey,
      name,
      description,
      clientAssignments,
      managerId,
      teamMemberIds,
      startDate,
      deadline,
      priority,
      status,
    } = req.body;

    if (status && !PROJECT_STATUS_LIST.includes(status)) {
      return res.status(400).json({ error: "Invalid project status" });
    }
    if (priority && !TASK_PRIORITY_LIST.includes(priority)) {
      return res.status(400).json({ error: "Invalid project priority" });
    }

    const nextStart = startDate !== undefined ? startDate : project.startDate;
    const nextDeadline = deadline !== undefined ? deadline : project.deadline;
    if (nextStart && nextDeadline && nextDeadline < nextStart) {
      return res.status(400).json({ error: "Deadline cannot be earlier than start date" });
    }

    if (Array.isArray(clientAssignments)) {
      await syncProjectClientAssignments(project._id, clientAssignments);
    }

    if (projectKey !== undefined && String(projectKey).trim() && req.user.role === "ADMIN") {
      project.projectKey = String(projectKey).trim().toUpperCase();
    }
    if (name !== undefined && String(name).trim()) project.name = String(name).trim();
    if (description !== undefined) project.description = String(description || "").trim();
    if (managerId !== undefined && req.user.role === "ADMIN") {
      project.managerId = managerId || null;
    }
    if (Array.isArray(teamMemberIds)) project.teamMemberIds = teamMemberIds;
    if (startDate !== undefined) project.startDate = startDate || null;
    if (deadline !== undefined) project.deadline = deadline || null;
    if (priority !== undefined) project.priority = priority;
    if (status !== undefined) project.status = status;

    await project.save();

    await logAudit({
      actor: req.user,
      action: "PROJECT_UPDATED",
      entityType: "Project",
      entityId: project._id,
      details: `Updated ${project.projectKey} (status: ${project.status})`,
    });

    return res.json({ project: project.toJSON() });
  } catch (err) {
    console.error("Update project error:", err);
    return res.status(400).json({ error: err.message || "Failed to update project" });
  }
});

// Admin deletes a project
router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);
    if (!project) {
      return res.status(404).json({ error: "Project not found" });
    }
    await Promise.all([
      Task.updateMany({ projectId: project._id }, { $set: { projectId: null } }),
      ProjectClientModule.deleteMany({ projectId: project._id }),
      ProjectClient.deleteMany({ projectId: project._id }),
      EmployeeAssignment.deleteMany({ projectId: project._id }),
    ]);

    await logAudit({
      actor: req.user,
      action: "PROJECT_DELETED",
      entityType: "Project",
      entityId: req.params.id,
      details: `Deleted project ${project.projectKey}: ${project.name}`,
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Delete project error:", err);
    return res.status(500).json({ error: "Failed to delete project" });
  }
});

module.exports = router;
