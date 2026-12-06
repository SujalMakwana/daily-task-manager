const express = require("express");
const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");
const User = require("../models/User");
const Department = require("../models/Department");
const { findAccountByEmail, findAccountById, getAllAccounts } = require("../utils/accounts");
const { logAudit } = require("../utils/audit");
const { requireAuth, requireAdmin, createToken, setSessionCookie } = require("../middleware/auth");

const router = express.Router();

// Role-scoped user directory
router.get("/users", requireAuth, async (req, res) => {
  try {
    const [accounts, departments] = await Promise.all([
      getAllAccounts(),
      Department.find(),
    ]);
    const deptMap = new Map(departments.map((d) => [d._id.toString(), d.name]));
    const nameMap = new Map(accounts.map((a) => [a.id, a.name]));

    const enriched = accounts.map((a) => ({
      ...a,
      departmentName: a.departmentId ? deptMap.get(a.departmentId) || null : null,
      managerName: a.managerId ? nameMap.get(a.managerId) || null : null,
    }));

    if (req.user.role === "ADMIN") {
      return res.json({ users: enriched });
    }
    if (req.user.role === "MANAGER") {
      const team = enriched.filter(
        (u) => u.id === req.user.id || u.managerId === req.user.id
      );
      return res.json({ users: team });
    }
    // Employee sees only themselves
    return res.json({ users: enriched.filter((u) => u.id === req.user.id) });
  } catch (err) {
    console.error("Fetch users error:", err);
    return res.status(500).json({ error: "Failed to fetch users" });
  }
});

// Admin-only: Create employee or manager account with credentials
router.post("/users", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, email, password, role, departmentId, designation, managerId, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: "Please enter a valid email address" });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const existing = await findAccountByEmail(normalizedEmail);
    if (existing) {
      return res.status(400).json({ error: "Email is already registered" });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const assignedRole = role === "MANAGER" ? "MANAGER" : "EMPLOYEE";

    if (role === "ADMIN") {
      const createdAdmin = await Admin.create({
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
      });
      await logAudit({
        actor: req.user,
        action: "ADMIN_CREATED",
        entityType: "Admin",
        entityId: createdAdmin._id,
        details: `Created admin ${normalizedEmail}`,
      });
      return res.status(201).json({ user: createdAdmin.toJSON() });
    }

    const createdUser = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: assignedRole,
      departmentId: departmentId || null,
      designation: designation ? String(designation).trim() : "",
      managerId: managerId || null,
      phone: phone ? String(phone).trim() : "",
      isActive: true,
    });

    await logAudit({
      actor: req.user,
      action: "EMPLOYEE_CREATED",
      entityType: "User",
      entityId: createdUser._id,
      details: `Created ${assignedRole} ${normalizedEmail}`,
    });

    return res.status(201).json({ user: createdUser.toJSON() });
  } catch (err) {
    console.error("Create user error:", err);
    return res.status(500).json({ error: "Failed to create employee account" });
  }
});

// Admin-only: Edit employee details, department, manager, active status, or reset password
router.put("/users/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, departmentId, designation, managerId, phone, isActive, newPassword } = req.body;

    const account = await findAccountById(id);
    if (!account) {
      return res.status(404).json({ error: "User not found" });
    }

    if (account.role === "ADMIN") {
      if (name && String(name).trim()) account.doc.name = String(name).trim();
      if (newPassword && String(newPassword).length >= 6) {
        account.doc.password = await bcrypt.hash(String(newPassword), 10);
      }
      await account.doc.save();
      return res.json({ user: account.doc.toJSON() });
    }

    const doc = account.doc;
    if (name !== undefined && String(name).trim()) doc.name = String(name).trim();
    if (departmentId !== undefined) doc.departmentId = departmentId || null;
    if (designation !== undefined) doc.designation = String(designation || "").trim();
    if (managerId !== undefined) doc.managerId = managerId && managerId !== id ? managerId : null;
    if (phone !== undefined) doc.phone = String(phone || "").trim();
    if (isActive !== undefined) doc.isActive = Boolean(isActive);
    if (newPassword) {
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }
      doc.password = await bcrypt.hash(String(newPassword), 10);
    }

    await doc.save();

    await logAudit({
      actor: req.user,
      action: "EMPLOYEE_UPDATED",
      entityType: "User",
      entityId: id,
      details: `Updated ${doc.email} (active: ${doc.isActive})`,
    });

    return res.json({ user: doc.toJSON() });
  } catch (err) {
    console.error("Update user error:", err);
    return res.status(500).json({ error: "Failed to update employee" });
  }
});

// Admin-only: Change role between ADMIN, MANAGER, and EMPLOYEE
router.patch("/users/:id/role", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const targetRole = role === "MEMBER" ? "EMPLOYEE" : role;

    if (!["ADMIN", "MANAGER", "EMPLOYEE"].includes(targetRole)) {
      return res.status(400).json({ error: "Role must be ADMIN, MANAGER, or EMPLOYEE" });
    }

    const account = await findAccountById(id);
    if (!account) {
      return res.status(404).json({ error: "User not found" });
    }

    if (account.role === targetRole) {
      return res.json({ user: account.json });
    }

    // Moving FROM Admin table TO User table (MANAGER or EMPLOYEE)
    if (account.role === "ADMIN" && targetRole !== "ADMIN") {
      if (id === req.user.id) {
        return res.status(400).json({ error: "You cannot remove your own admin access" });
      }
      const adminCount = await Admin.countDocuments();
      if (adminCount <= 1) {
        return res.status(400).json({ error: "At least one admin must remain in the workspace" });
      }

      const createdUser = await User.create({
        _id: account.doc._id,
        name: account.doc.name,
        email: account.doc.email,
        password: account.doc.password,
        role: targetRole,
        avatarUrl: account.doc.avatarUrl || null,
        isActive: true,
        createdAt: account.doc.createdAt,
      });
      await Admin.deleteOne({ _id: account.doc._id });

      await logAudit({
        actor: req.user,
        action: "ROLE_CHANGED",
        entityType: "User",
        entityId: id,
        details: `Changed ${account.doc.email} from ADMIN to ${targetRole}`,
      });

      return res.json({ user: createdUser.toJSON() });
    }

    // Moving FROM User table TO Admin table
    if (account.role !== "ADMIN" && targetRole === "ADMIN") {
      const createdAdmin = await Admin.create({
        _id: account.doc._id,
        name: account.doc.name,
        email: account.doc.email,
        password: account.doc.password,
        avatarUrl: account.doc.avatarUrl || null,
        createdAt: account.doc.createdAt,
      });
      await User.deleteOne({ _id: account.doc._id });

      await logAudit({
        actor: req.user,
        action: "ROLE_CHANGED",
        entityType: "Admin",
        entityId: id,
        details: `Promoted ${account.doc.email} to ADMIN`,
      });

      return res.json({ user: createdAdmin.toJSON() });
    }

    // Switching between MANAGER and EMPLOYEE within User table
    account.doc.role = targetRole;
    await account.doc.save();

    await logAudit({
      actor: req.user,
      action: "ROLE_CHANGED",
      entityType: "User",
      entityId: id,
      details: `Changed ${account.doc.email} from ${account.role} to ${targetRole}`,
    });

    return res.json({ user: account.doc.toJSON() });
  } catch (err) {
    console.error("Update user role error:", err);
    return res.status(500).json({ error: "Failed to update user role" });
  }
});

router.get("/user/profile", requireAuth, async (req, res) => {
  try {
    const account = await findAccountById(req.user.id);
    if (!account) return res.status(404).json({ error: "User not found" });
    return res.json({ user: account.json });
  } catch (err) {
    console.error("Profile GET error:", err);
    return res.status(500).json({ error: "Failed to load profile" });
  }
});

router.patch("/user/profile", requireAuth, async (req, res) => {
  try {
    const { name, avatarUrl, phone, currentPassword, newPassword } = req.body;
    const account = await findAccountById(req.user.id);
    if (!account) return res.status(404).json({ error: "User not found" });
    const user = account.doc;

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
    }
    if (avatarUrl !== undefined) {
      user.avatarUrl = avatarUrl ? String(avatarUrl).trim() : null;
    }
    if (phone !== undefined && account.role !== "ADMIN") {
      user.phone = String(phone || "").trim();
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: "Current password is required" });
      }
      const valid = await bcrypt.compare(currentPassword, user.password);
      if (!valid) {
        return res.status(400).json({ error: "Current password is incorrect" });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ error: "New password must be at least 6 characters" });
      }
      user.password = await bcrypt.hash(newPassword, 10);
    }

    await user.save();
    const userJson = user.toJSON();
    userJson.role = account.role;
    const token = createToken(userJson);
    setSessionCookie(res, token);

    return res.json({ user: userJson });
  } catch (err) {
    console.error("Profile PATCH error:", err);
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

module.exports = router;
