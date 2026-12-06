const express = require("express");
const Notification = require("../models/Notification");
const Task = require("../models/Task");
const DailyReport = require("../models/DailyReport");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Get current user's notifications + live smart reminders (overdue/upcoming/daily report)
router.get("/", requireAuth, async (req, res) => {
  try {
    const today = new Date().toISOString().split("T")[0];
    const [notifications, userTasks, todayReport] = await Promise.all([
      Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(30),
      Task.find({ assigneeId: req.user.id }),
      DailyReport.findOne({ userId: req.user.id, date: today }),
    ]);

    const reminders = [];
    const overdueCount = userTasks.filter(
      (t) => t.dueDate && t.dueDate < today && t.status !== "Completed" && t.status !== "Cancelled"
    ).length;

    if (overdueCount > 0) {
      reminders.push({
        id: "rem-overdue",
        type: "OVERDUE",
        title: "Overdue Tasks",
        message: `You have ${overdueCount} overdue task${overdueCount > 1 ? "s" : ""} past due date.`,
        link: "/tasks",
        isRead: false,
      });
    }

    if (!todayReport && req.user.role !== "ADMIN") {
      reminders.push({
        id: "rem-daily-report",
        type: "REPORT_REMINDER",
        title: "Daily Work Report Pending",
        message: "Remember to submit your Daily Work Report before end of day.",
        link: "/daily-reports",
        isRead: false,
      });
    }

    const items = notifications.map((n) => n.toJSON());
    const unreadCount = items.filter((n) => !n.isRead).length + reminders.length;

    return res.json({
      notifications: items,
      reminders,
      unreadCount,
    });
  } catch (err) {
    console.error("Get notifications error:", err);
    return res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

router.patch("/read-all", requireAuth, async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user.id, isRead: false }, { $set: { isRead: true } });
    return res.json({ success: true });
  } catch (err) {
    console.error("Read all notifications error:", err);
    return res.status(500).json({ error: "Failed to mark notifications as read" });
  }
});

router.patch("/:id/read", requireAuth, async (req, res) => {
  try {
    await Notification.updateOne(
      { _id: req.params.id, userId: req.user.id },
      { $set: { isRead: true } }
    );
    return res.json({ success: true });
  } catch (err) {
    console.error("Read notification error:", err);
    return res.status(500).json({ error: "Failed to mark notification as read" });
  }
});

module.exports = router;
