const express = require("express");
const Module = require("../models/Module");
const Client = require("../models/Client");
const Task = require("../models/Task");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const filter = req.query.clientId ? { clientId: req.query.clientId } : {};
    const [allModules, allClients, allTasks] = await Promise.all([
      Module.find(filter).sort({ sortOrder: 1, createdAt: 1 }),
      Client.find(),
      Task.find(),
    ]);

    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.toJSON()]));

    const moduleData = allModules.map((mod) => {
      const m = mod.toJSON();
      const modTasks = allTasks.filter((t) => t.moduleId?.toString() === m.id);
      const totalMinutes = modTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);
      return {
        ...m,
        client: m.clientId ? clientMap.get(m.clientId) || null : null,
        taskCount: modTasks.length,
        totalMinutes,
      };
    });

    return res.json({ modules: moduleData });
  } catch (err) {
    console.error("Fetch modules error:", err);
    return res.status(500).json({ error: "Failed to fetch modules" });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, description, clientId, isActive } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Module name is required" });
    }

    const maxOrder = await Module.findOne().sort({ sortOrder: -1 });
    const newModule = await Module.create({
      name: String(name).trim(),
      description: description ? String(description).trim() : null,
      clientId: clientId || null,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      sortOrder: (maxOrder?.sortOrder || 0) + 1,
    });

    return res.status(201).json({ module: newModule.toJSON() });
  } catch (err) {
    console.error("Create module error:", err);
    return res.status(500).json({ error: "Failed to create module" });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { name, description, clientId, isActive } = req.body;
    const updated = await Module.findByIdAndUpdate(
      req.params.id,
      {
        ...(name !== undefined && { name: String(name).trim() }),
        ...(description !== undefined && { description: description ? String(description).trim() : null }),
        ...(clientId !== undefined && { clientId: clientId || null }),
        ...(isActive !== undefined && { isActive: Boolean(isActive) }),
      },
      { new: true }
    );

    if (!updated) return res.status(404).json({ error: "Module not found" });
    return res.json({ module: updated.toJSON() });
  } catch (err) {
    console.error("Update module error:", err);
    return res.status(500).json({ error: "Failed to update module" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await Module.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Module not found" });
    await Task.updateMany({ moduleId: req.params.id }, { moduleId: null });
    return res.json({ success: true, module: deleted.toJSON() });
  } catch (err) {
    console.error("Delete module error:", err);
    return res.status(500).json({ error: "Failed to delete module" });
  }
});

module.exports = router;
