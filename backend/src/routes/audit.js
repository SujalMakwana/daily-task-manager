const express = require("express");
const AuditLog = require("../models/AuditLog");
const Admin = require("../models/Admin");
const User = require("../models/User");
const Department = require("../models/Department");
const Client = require("../models/Client");
const Project = require("../models/Project");
const ProjectClient = require("../models/ProjectClient");
const ProjectClientModule = require("../models/ProjectClientModule");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const Module = require("../models/Module");
const Task = require("../models/Task");
const TimeLog = require("../models/TimeLog");
const Comment = require("../models/Comment");
const Activity = require("../models/Activity");
const DailyReport = require("../models/DailyReport");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { logAudit } = require("../utils/audit");

const router = express.Router();

// Admin-only: View system audit logs
router.get("/audit-logs", requireAuth, requireAdmin, async (req, res) => {
  try {
    const limit = Math.min(200, Number(req.query.limit) || 100);
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(limit);
    return res.json({ logs: logs.map((l) => l.toJSON()) });
  } catch (err) {
    console.error("Audit logs error:", err);
    return res.status(500).json({ error: "Failed to fetch audit logs" });
  }
});

// Admin-only: Download complete database JSON backup
router.get("/backup", requireAuth, requireAdmin, async (req, res) => {
  try {
    const [
      admins,
      users,
      departments,
      clients,
      projects,
      projectClients,
      projectClientModules,
      employeeAssignments,
      modules,
      tasks,
      timeLogs,
      comments,
      activities,
      dailyReports,
    ] = await Promise.all([
      Admin.find().select("-password"),
      User.find().select("-password"),
      Department.find(),
      Client.find(),
      Project.find(),
      ProjectClient.find(),
      ProjectClientModule.find(),
      EmployeeAssignment.find(),
      Module.find(),
      Task.find(),
      TimeLog.find(),
      Comment.find(),
      Activity.find(),
      DailyReport.find(),
    ]);

    await logAudit({
      actor: req.user,
      action: "DATABASE_BACKUP_EXPORTED",
      entityType: "System",
      details: "Admin exported full database JSON backup",
    });

    const backup = {
      exportedAt: new Date().toISOString(),
      exportedBy: req.user.email,
      collections: {
        admins,
        users,
        departments,
        clients,
        projects,
        projectClients,
        projectClientModules,
        employeeAssignments,
        modules,
        tasks,
        timeLogs,
        comments,
        activities,
        dailyReports,
      },
    };

    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="daily-task-backup-${new Date().toISOString().split("T")[0]}.json"`
    );
    return res.send(JSON.stringify(backup, null, 2));
  } catch (err) {
    console.error("Backup export error:", err);
    return res.status(500).json({ error: "Failed to generate database backup" });
  }
});

module.exports = router;
