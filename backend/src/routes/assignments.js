const express = require("express");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const Project = require("../models/Project");
const ProjectClient = require("../models/ProjectClient");
const ProjectClientModule = require("../models/ProjectClientModule");
const Client = require("../models/Client");
const Module = require("../models/Module");
const Department = require("../models/Department");
const { getAllAccounts, findAccountById, getTeamMemberIds } = require("../utils/accounts");
const { logAudit, createNotification } = require("../utils/audit");
const { requireAuth, requireManagerOrAdmin } = require("../middleware/auth");

const router = express.Router();

// Get employee assignments (role-scoped, filterable)
router.get("/", requireAuth, async (req, res) => {
  try {
    const { employeeId, departmentId, projectId, clientId, moduleId, status, dateFrom, dateTo, search } =
      req.query;

    const [assignments, accounts, departments, projects, clients, modules] = await Promise.all([
      EmployeeAssignment.find().sort({ assignedDate: -1, createdAt: -1 }),
      getAllAccounts(),
      Department.find(),
      Project.find(),
      Client.find(),
      Module.find(),
    ]);

    const userMap = new Map(accounts.map((a) => [a.id, a]));
    const deptMap = new Map(departments.map((d) => [d._id.toString(), d.name]));
    const projectMap = new Map(projects.map((p) => [p._id.toString(), p.toJSON()]));
    const clientMap = new Map(clients.map((c) => [c._id.toString(), c.toJSON()]));
    const moduleMap = new Map(modules.map((m) => [m._id.toString(), m.toJSON()]));

    let allowedEmployeeIds = null;
    if (req.user.role === "EMPLOYEE") {
      allowedEmployeeIds = new Set([req.user.id]);
    } else if (req.user.role === "MANAGER") {
      const teamIds = await getTeamMemberIds(req.user.id);
      allowedEmployeeIds = new Set([req.user.id, ...teamIds]);
    }

    let enriched = assignments.map((a) => {
      const aj = a.toJSON();
      const emp = userMap.get(aj.employeeId);
      const assigner = aj.assignedBy ? userMap.get(aj.assignedBy) : null;
      const proj = projectMap.get(aj.projectId);
      const cli = clientMap.get(aj.clientId);
      const mod = moduleMap.get(aj.clientModuleId);

      return {
        ...aj,
        employeeName: emp?.name || "Unknown",
        employeeEmail: emp?.email || "",
        departmentId: emp?.departmentId || null,
        departmentName: emp?.departmentId ? deptMap.get(emp.departmentId) || "Unassigned" : "Unassigned",
        projectName: proj?.name || "Unknown Project",
        projectKey: proj?.projectKey || "",
        clientName: cli?.name || "Unknown Client",
        moduleName: mod?.name || "Unknown Module",
        moduleCode: mod?.moduleCode || "",
        assignedByName: assigner?.name || "System",
      };
    });

    if (allowedEmployeeIds) {
      enriched = enriched.filter((a) => allowedEmployeeIds.has(a.employeeId));
    }
    if (employeeId && employeeId !== "ALL") enriched = enriched.filter((a) => a.employeeId === String(employeeId));
    if (departmentId && departmentId !== "ALL") {
      enriched = enriched.filter((a) => a.departmentId === String(departmentId));
    }
    if (projectId && projectId !== "ALL") enriched = enriched.filter((a) => a.projectId === String(projectId));
    if (clientId && clientId !== "ALL") enriched = enriched.filter((a) => a.clientId === String(clientId));
    if (moduleId && moduleId !== "ALL") enriched = enriched.filter((a) => a.clientModuleId === String(moduleId));
    if (status && status !== "ALL") enriched = enriched.filter((a) => a.status === String(status));
    if (dateFrom) enriched = enriched.filter((a) => a.assignedDate >= String(dateFrom));
    if (dateTo) enriched = enriched.filter((a) => a.assignedDate <= String(dateTo));
    if (search && String(search).trim()) {
      const q = String(search).toLowerCase().trim();
      enriched = enriched.filter(
        (a) =>
          a.employeeName.toLowerCase().includes(q) ||
          a.projectName.toLowerCase().includes(q) ||
          a.clientName.toLowerCase().includes(q) ||
          a.moduleName.toLowerCase().includes(q)
      );
    }

    return res.json({ assignments: enriched });
  } catch (err) {
    console.error("Get assignments error:", err);
    return res.status(500).json({ error: "Failed to fetch employee assignments" });
  }
});

// Admin or Manager assigns an employee to Project -> Client -> Module(s)
router.post("/", requireAuth, requireManagerOrAdmin, async (req, res) => {
  try {
    const { employeeId, projectId, clientId, moduleIds } = req.body;
    if (!employeeId || !projectId || !clientId || !Array.isArray(moduleIds) || moduleIds.length === 0) {
      return res.status(400).json({
        error: "Employee, Project, Client, and at least one Module are required",
      });
    }

    const [emp, proj, pc] = await Promise.all([
      findAccountById(employeeId),
      Project.findById(projectId),
      ProjectClient.findOne({ projectId, clientId, isActive: true }),
    ]);

    if (!emp || emp.json.isActive === false) {
      return res.status(404).json({ error: "Active employee not found" });
    }
    if (!proj) return res.status(404).json({ error: "Project not found" });
    if (!pc) {
      return res.status(400).json({ error: "Selected client is not assigned to this project" });
    }

    if (req.user.role === "MANAGER" && proj.managerId?.toString() !== req.user.id) {
      return res.status(403).json({ error: "Forbidden: You are not the manager of this project" });
    }

    const today = new Date().toISOString().split("T")[0];
    const created = [];

    for (const mid of [...new Set(moduleIds.map(String))]) {
      const pcm = await ProjectClientModule.findOne({
        projectId,
        clientId,
        clientModuleId: mid,
        isActive: true,
      });
      if (!pcm) {
        return res.status(400).json({
          error: "One or more selected modules are not assigned to this client within the project",
        });
      }

      let existing = await EmployeeAssignment.findOne({
        employeeId,
        projectClientModuleId: pcm._id,
      });
      if (existing) {
        if (existing.status !== "ACTIVE") {
          existing.status = "ACTIVE";
          existing.assignedBy = req.user.id;
          existing.assignedDate = today;
          await existing.save();
          created.push(existing.toJSON());
        }
        continue;
      }

      const doc = await EmployeeAssignment.create({
        employeeId,
        projectId,
        projectClientId: pc._id,
        projectClientModuleId: pcm._id,
        clientId,
        clientModuleId: mid,
        assignedBy: req.user.id,
        assignedDate: today,
        status: "ACTIVE",
      });
      created.push(doc.toJSON());
    }

    // Keep Project.teamMemberIds in sync
    if (!proj.teamMemberIds.some((id) => id.toString() === String(employeeId))) {
      proj.teamMemberIds.push(employeeId);
      await proj.save();
    }

    await logAudit({
      actor: req.user,
      action: "EMPLOYEE_ASSIGNED",
      entityType: "Project",
      entityId: projectId,
      details: `Assigned ${emp.json.name} to ${proj.name} (${created.length} module(s))`,
    });

    await createNotification({
      userId: employeeId,
      type: "TASK_ASSIGNED",
      title: `Assigned to Project ${proj.projectKey}`,
      message: `${req.user.name} assigned you to ${proj.name}.`,
      link: "/dashboard",
    });

    return res.status(201).json({ assignments: created });
  } catch (err) {
    console.error("Create assignment error:", err);
    return res.status(500).json({ error: "Failed to assign employee" });
  }
});

// Toggle assignment status (ACTIVE / INACTIVE)
router.patch("/:id", requireAuth, requireManagerOrAdmin, async (req, res) => {
  try {
    const assignment = await EmployeeAssignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Assignment not found" });

    const { status } = req.body;
    if (status !== "ACTIVE" && status !== "INACTIVE") {
      return res.status(400).json({ error: "Status must be ACTIVE or INACTIVE" });
    }

    assignment.status = status;
    await assignment.save();

    return res.json({ assignment: assignment.toJSON() });
  } catch (err) {
    console.error("Update assignment error:", err);
    return res.status(500).json({ error: "Failed to update assignment" });
  }
});

module.exports = router;
