const express = require("express");
const Department = require("../models/Department");
const User = require("../models/User");
const { getAllAccounts } = require("../utils/accounts");
const { logAudit } = require("../utils/audit");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/", requireAuth, async (_req, res) => {
  try {
    const [departments, accounts, users] = await Promise.all([
      Department.find().sort({ name: 1 }),
      getAllAccounts(),
      User.find(),
    ]);

    const nameMap = new Map(accounts.map((a) => [a.id, a.name]));
    const countMap = {};
    users.forEach((u) => {
      if (u.departmentId) {
        const did = u.departmentId.toString();
        countMap[did] = (countMap[did] || 0) + 1;
      }
    });

    const enriched = departments.map((d) => {
      const dj = d.toJSON();
      return {
        ...dj,
        managerName: dj.managerId ? nameMap.get(dj.managerId) || null : null,
        employeeCount: countMap[dj.id] || 0,
      };
    });

    return res.json({ departments: enriched });
  } catch (err) {
    console.error("Get departments error:", err);
    return res.status(500).json({ error: "Failed to fetch departments" });
  }
});

router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, description, workingDays, managerId } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Department name is required" });
    }

    const existing = await Department.findOne({ name: String(name).trim() });
    if (existing) {
      return res.status(400).json({ error: "Department already exists" });
    }

    const dept = await Department.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : "",
      workingDays: Array.isArray(workingDays) && workingDays.length > 0
        ? workingDays
        : ["Mon", "Tue", "Wed", "Thu", "Fri"],
      managerId: managerId || null,
      isActive: true,
    });

    await logAudit({
      actor: req.user,
      action: "DEPARTMENT_CREATED",
      entityType: "Department",
      entityId: dept._id,
      details: `Created department ${dept.name}`,
    });

    return res.status(201).json({ department: dept.toJSON() });
  } catch (err) {
    console.error("Create department error:", err);
    return res.status(500).json({ error: "Failed to create department" });
  }
});

router.put("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, description, workingDays, managerId, isActive } = req.body;
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ error: "Department not found" });
    }

    if (name !== undefined && String(name).trim()) dept.name = String(name).trim();
    if (description !== undefined) dept.description = String(description || "").trim();
    if (Array.isArray(workingDays)) dept.workingDays = workingDays;
    if (managerId !== undefined) dept.managerId = managerId || null;
    if (isActive !== undefined) dept.isActive = Boolean(isActive);

    await dept.save();

    await logAudit({
      actor: req.user,
      action: "DEPARTMENT_UPDATED",
      entityType: "Department",
      entityId: dept._id,
      details: `Updated department ${dept.name}`,
    });

    return res.json({ department: dept.toJSON() });
  } catch (err) {
    console.error("Update department error:", err);
    return res.status(500).json({ error: "Failed to update department" });
  }
});

router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      return res.status(404).json({ error: "Department not found" });
    }

    await Department.deleteOne({ _id: dept._id });
    await User.updateMany({ departmentId: dept._id }, { $set: { departmentId: null } });

    await logAudit({
      actor: req.user,
      action: "DEPARTMENT_DELETED",
      entityType: "Department",
      entityId: req.params.id,
      details: `Deleted department ${dept.name}`,
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Delete department error:", err);
    return res.status(500).json({ error: "Failed to delete department" });
  }
});

module.exports = router;
