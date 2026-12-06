const jwt = require("jsonwebtoken");

const SESSION_COOKIE_NAME = "daily_task_session_token";
const SECRET = process.env.AUTH_SECRET || "daily-task-tracker-default-secret-salt-2025";

function createToken(user) {
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl || null,
    },
    SECRET,
    { expiresIn: "7d" }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}

function extractToken(req) {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    req.user = verifyToken(token);
  } else {
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  const user = token ? verifyToken(token) : null;
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "ADMIN") {
    return res.status(403).json({ error: "Forbidden: Admin access required" });
  }
  next();
}

function requireManagerOrAdmin(req, res, next) {
  if (!req.user || (req.user.role !== "ADMIN" && req.user.role !== "MANAGER")) {
    return res.status(403).json({ error: "Forbidden: Manager or Admin access required" });
  }
  next();
}

function setSessionCookie(res, token) {
  const isHttps = process.env.HTTPS === "true" || process.env.RENDER === "true";
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 1000 * 60 * 60 * 24 * 7,
  });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE_NAME, { path: "/" });
}

module.exports = {
  SESSION_COOKIE_NAME,
  createToken,
  verifyToken,
  optionalAuth,
  requireAuth,
  requireAdmin,
  requireManagerOrAdmin,
  setSessionCookie,
  clearSessionCookie,
};
