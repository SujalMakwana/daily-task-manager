const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { requireAuth, createToken, setSessionCookie } = require("../middleware/auth");

const router = express.Router();

router.get("/users", requireAuth, async (_req, res) => {
  try {
    const users = await User.find().sort({ createdAt: 1 });
    return res.json({ users: users.map((u) => u.toJSON()) });
  } catch (err) {
    console.error("Fetch users error:", err);
    return res.status(500).json({ error: "Failed to fetch users" });
  }
});

router.get("/user/profile", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({ user: user.toJSON() });
  } catch (err) {
    console.error("Profile GET error:", err);
    return res.status(500).json({ error: "Failed to load profile" });
  }
});

router.patch("/user/profile", requireAuth, async (req, res) => {
  try {
    const { name, avatarUrl, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });

    if (name !== undefined && String(name).trim()) {
      user.name = String(name).trim();
    }
    if (avatarUrl !== undefined) {
      user.avatarUrl = avatarUrl ? String(avatarUrl).trim() : null;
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
    const token = createToken(userJson);
    setSessionCookie(res, token);

    return res.json({ user: userJson });
  } catch (err) {
    console.error("Profile PATCH error:", err);
    return res.status(500).json({ error: "Failed to update profile" });
  }
});

module.exports = router;
