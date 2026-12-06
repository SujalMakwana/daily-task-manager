const AuditLog = require("../models/AuditLog");
const Notification = require("../models/Notification");

async function logAudit({ actor, action, entityType, entityId = null, details = "" }) {
  try {
    await AuditLog.create({
      actorId: actor?.id || null,
      actorName: actor?.name || "System",
      actorRole: actor?.role || "SYSTEM",
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      details,
    });
  } catch (err) {
    console.error("AuditLog write error:", err.message);
  }
}

async function createNotification({ userId, type = "SYSTEM", title, message, link = "/tasks" }) {
  if (!userId) return;
  try {
    await Notification.create({
      userId,
      type,
      title,
      message,
      link,
    });
  } catch (err) {
    console.error("Notification write error:", err.message);
  }
}

module.exports = { logAudit, createNotification };
