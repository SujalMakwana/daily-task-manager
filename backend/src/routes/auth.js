const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { findAccountByEmail } = require("../utils/accounts");
const { logAudit } = require("../utils/audit");
const {
  createToken,
  optionalAuth,
  setSessionCookie,
  clearSessionCookie,
} = require("../middleware/auth");

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email and password are required" });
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

    const hashedPassword = await bcrypt.hash(password, 10);

    // Self-registration always creates an EMPLOYEE in the User table
    const newUser = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "EMPLOYEE",
      isActive: true,
    });

    const userJson = newUser.toJSON();
    const token = createToken(userJson);
    setSessionCookie(res, token);

    await logAudit({
      actor: userJson,
      action: "USER_REGISTERED",
      entityType: "User",
      entityId: userJson.id,
      details: `Registered account ${userJson.email}`,
    });

    return res.json({ success: true, user: userJson, token });
  } catch (err) {
    console.error("Register error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const account = await findAccountByEmail(email);
    if (!account) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (account.json.isActive === false) {
      return res.status(403).json({ error: "Your account has been deactivated. Contact Admin." });
    }

    const isValid = await bcrypt.compare(password, account.doc.password);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const userJson = account.json;
    const token = createToken(userJson);
    setSessionCookie(res, token);

    await logAudit({
      actor: userJson,
      action: "USER_LOGIN",
      entityType: account.role === "ADMIN" ? "Admin" : "User",
      entityId: userJson.id,
      details: `Signed in (${userJson.role})`,
    });

    return res.json({ success: true, user: userJson, token });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/logout", (_req, res) => {
  clearSessionCookie(res);
  return res.json({ success: true });
});

router.get("/me", optionalAuth, (req, res) => {
  if (!req.user) {
    return res.status(401).json({ user: null });
  }
  return res.json({ user: req.user });
});

module.exports = router;
