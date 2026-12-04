const express = require("express");
const Client = require("../models/Client");
const Module = require("../models/Module");
const Task = require("../models/Task");
const TimeLog = require("../models/TimeLog");
const Comment = require("../models/Comment");
const Activity = require("../models/Activity");

const router = express.Router();

router.get("/", async (_req, res) => {
  try {
    const [allClients, allModules, allTasks] = await Promise.all([
      Client.find().sort({ sortOrder: 1, createdAt: 1 }),
      Module.find(),
      Task.find(),
    ]);

    const clientData = allClients.map((client) => {
      const c = client.toJSON();
      const clientMods = allModules.filter((m) => m.clientId?.toString() === c.id).map((m) => m.toJSON());
      const clientTasks = allTasks.filter((t) => t.clientId?.toString() === c.id);
      const totalMinutes = clientTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);

      return {
        ...c,
        modules: clientMods,
        taskCount: clientTasks.length,
        totalMinutes,
      };
    });

    return res.json({ clients: clientData });
  } catch (err) {
    console.error("Fetch clients error:", err);
    return res.status(500).json({ error: "Failed to fetch clients" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, company, email, phone, isActive } = req.body;
    if (!name || !company) {
      return res.status(400).json({ error: "Name and company are required" });
    }

    const maxOrder = await Client.findOne().sort({ sortOrder: -1 });
    const newClient = await Client.create({
      name: String(name).trim(),
      company: String(company).trim(),
      email: email ? String(email).trim() : null,
      phone: phone ? String(phone).trim() : null,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      sortOrder: (maxOrder?.sortOrder || 0) + 1,
    });

    return res.status(201).json({ client: newClient.toJSON() });
  } catch (err) {
    console.error("Create client error:", err);
    return res.status(500).json({ error: "Failed to create client" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { name, company, email, phone, isActive } = req.body;
    const updated = await Client.findByIdAndUpdate(
      req.params.id,
      {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(company !== undefined && { company: String(company).trim() }),
        ...(email !== undefined && { email: email ? String(email).trim() : null }),
        ...(phone !== undefined && { phone: phone ? String(phone).trim() : null }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: "Client not found" });
    return res.json({ client: updated.toJSON() });
  } catch (err) {
    console.error("Update client error:", err);
    return res.status(500).json({ error: "Failed to update client" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Client.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Client not found" });

    const removedTasks = await Task.find({ clientId: req.params.id });
    const removedTaskIds = removedTasks.map((t) => t._id);
    if (removedTaskIds.length > 0) {
      await Promise.all([
        TimeLog.deleteMany({ taskId: { $in: removedTaskIds } }),
        Comment.deleteMany({ taskId: { $in: removedTaskIds } }),
        Activity.deleteMany({ taskId: { $in: removedTaskIds } }),
        Task.deleteMany({ clientId: req.params.id }),
      ]);
    }
    await Module.updateMany({ clientId: req.params.id }, { clientId: null });

    return res.json({ success: true, client: deleted.toJSON() });
  } catch (err) {
    console.error("Delete client error:", err);
    return res.status(500).json({ error: "Failed to delete client" });
  }
});

module.exports = router;
