const express = require("express");
const { seedDatabase } = require("../config/seed");

const router = express.Router();

router.post("/", async (_req, res) => {
  try {
    await seedDatabase({ reset: true });
    return res.json({
      success: true,
      message: "MongoDB reset with 1 Admin user, 36 clients, 20 modules, and 0 tasks.",
    });
  } catch (err) {
    console.error("Seed error:", err);
    return res.status(500).json({ error: "Failed to reset database" });
  }
});

module.exports = router;
