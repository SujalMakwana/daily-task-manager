const express = require("express");
const Module = require("../models/Module");
const Client = require("../models/Client");
const Task = require("../models/Task");
const ProjectClientModule = require("../models/ProjectClientModule");
const { isDoneStatus, isInProgressStatus } = require("../config/constants");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// Get modules (optionally filtered by clientId or active=true)
router.get("/", requireAuth, async (req, res) => {
  try {
    const filter = {};
    if (req.query.clientId) {
      filter.$or = [{ clientIds: req.query.clientId }, { clientId: req.query.clientId }];
    }
    if (req.query.active === "true") filter.isActive = true;

    const [allModules, allClients, allTasks, allPcms] = await Promise.all([
      Module.find(filter).sort({ sortOrder: 1, createdAt: 1 }),
      Client.find(),
      Task.find(),
      ProjectClientModule.find({ isActive: true }),
    ]);

    const clientMap = new Map(allClients.map((c) => [c._id.toString(), c.toJSON()]));
    const today = new Date().toISOString().split("T")[0];

    const moduleData = allModules.map((mod) => {
      const m = mod.toJSON();
      const modTasks = allTasks.filter((t) => t.moduleId?.toString() === m.id);
      const completedTasks = modTasks.filter((t) => isDoneStatus(t.status)).length;
      const pendingTasks = modTasks.filter((t) => t.status === "Pending").length;
      const inProgressTasks = modTasks.filter((t) => isInProgressStatus(t.status)).length;
      const overdueTasks = modTasks.filter(
        (t) => t.dueDate && t.dueDate < today && !isDoneStatus(t.status) && t.status !== "Cancelled"
      ).length;
      const totalMinutes = modTasks.reduce((sum, t) => sum + (t.totalMinutes || 0), 0);
      const progress = modTasks.length > 0 ? Math.round((completedTasks / modTasks.length) * 100) : 0;
      const projectCount = new Set(
        allPcms.filter((pcm) => pcm.clientModuleId?.toString() === m.id).map((pcm) => pcm.projectId.toString())
      ).size;

      const assignedClients = (m.clientIds || []).map((cid) => clientMap.get(cid)).filter(Boolean);

      return {
        ...m,
        clients: assignedClients,
        client: assignedClients[0] || null,
        projectCount,
        taskCount: modTasks.length,
        totalTasks: modTasks.length,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        overdueTasks,
        progress,
        totalMinutes,
      };
    });

    return res.json({ modules: moduleData });
  } catch (err) {
    console.error("Fetch modules error:", err);
    return res.status(500).json({ error: "Failed to fetch modules" });
  }
});

// Admin creates a single unique module (assignable to one or multiple Clients)
router.post("/", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { name, moduleCode, description, clientId, clientIds, isActive } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "Module name is required" });
    }
    const targetClientIds = Array.isArray(clientIds) && clientIds.length > 0
      ? [...new Set(clientIds.map(String).filter(Boolean))]
      : clientId
      ? [String(clientId)]
      : [];

    if (targetClientIds.length === 0) {
      return res.status(400).json({ error: "At least one client is required for a module" });
    }

    const clients = await Client.find({ _id: { $in: targetClientIds } });
    if (clients.length === 0) {
      return res.status(404).json({ error: "Selected client(s) not found" });
    }

    const cleanName = String(name).trim();
    const duplicate = await Module.findOne({
      name: {
        $regex: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      },
    });
    if (duplicate) {
      return res.status(409).json({
        error: `Module "${cleanName}" already exists. Edit the existing module to assign more clients.`,
      });
    }

    let code = moduleCode ? String(moduleCode).trim().toUpperCase() : "";
    if (!code) {
      const count = await Module.countDocuments();
      code = `MOD-${String(count + 1).padStart(3, "0")}`;
    }

    const maxOrder = await Module.findOne().sort({ sortOrder: -1 });
    const newModule = await Module.create({
      name: cleanName,
      moduleCode: code,
      description: description ? String(description).trim() : null,
      clientId: targetClientIds[0],
      clientIds: targetClientIds,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      sortOrder: (maxOrder?.sortOrder || 0) + 1,
    });

    return res.status(201).json({ module: newModule.toJSON() });
  } catch (err) {
    console.error("Create module error:", err);
    return res.status(500).json({ error: "Failed to create module" });
  }
});

// Admin creates unique modules and assigns them to one or multiple Clients (never duplicates module names)
router.post("/bulk", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { clientId, clientIds, modules: rawModules, linkIfExists } = req.body;
    const targetClientIds = Array.isArray(clientIds) && clientIds.length > 0
      ? [...new Set(clientIds.map(String).filter(Boolean))]
      : clientId
      ? [String(clientId)]
      : [];

    if (targetClientIds.length === 0) {
      return res.status(400).json({ error: "At least one client is required" });
    }
    if (!Array.isArray(rawModules) || rawModules.length === 0) {
      return res.status(400).json({ error: "At least one module is required" });
    }

    const clients = await Client.find({ _id: { $in: targetClientIds } });
    if (clients.length === 0) {
      return res.status(404).json({ error: "Selected client(s) not found" });
    }

    const allExistingMods = await Module.find();
    const existingByName = new Map(
      allExistingMods.map((m) => [m.name.trim().toLowerCase(), m])
    );
    let nextCodeNum = allExistingMods.length + 1;
    let nextOrder = allExistingMods.reduce((max, m) => Math.max(max, m.sortOrder || 0), 0) + 1;

    const created = [];
    const skipped = [];

    for (const item of rawModules) {
      const modName = typeof item === "string" ? item.trim() : String(item?.name || "").trim();
      if (!modName) continue;

      const key = modName.toLowerCase();
      const existingMod = existingByName.get(key);
      if (existingMod) {
        if (linkIfExists) {
          const currentIds = new Set([
            ...(existingMod.clientIds || []).map((id) => id.toString()),
            ...(existingMod.clientId ? [existingMod.clientId.toString()] : []),
          ]);
          targetClientIds.forEach((cid) => currentIds.add(cid));
          existingMod.clientIds = [...currentIds];
          if (!existingMod.clientId) existingMod.clientId = targetClientIds[0];
          await existingMod.save();
          created.push(existingMod.toJSON());
        } else {
          skipped.push(existingMod.name);
        }
        continue;
      }

      const rawCode = typeof item === "object" && item?.moduleCode ? String(item.moduleCode).trim().toUpperCase() : "";
      const code = rawCode || `MOD-${String(nextCodeNum++).padStart(3, "0")}`;
      const desc = typeof item === "object" && item?.description ? String(item.description).trim() : null;
      const active = typeof item === "object" && item?.isActive !== undefined ? Boolean(item.isActive) : true;

      const doc = await Module.create({
        name: modName,
        moduleCode: code,
        description: desc,
        clientId: targetClientIds[0],
        clientIds: targetClientIds,
        isActive: active,
        sortOrder: nextOrder++,
      });
      existingByName.set(key, doc);
      created.push(doc.toJSON());
    }

    if (created.length === 0 && skipped.length > 0) {
      return res.status(409).json({
        error: `Module(s) already exist: ${[...new Set(skipped)].join(", ")}. Edit the existing module to assign more clients.`,
      });
    }

    return res.status(201).json({ modules: created, skipped: [...new Set(skipped)] });
  } catch (err) {
    console.error("Bulk create modules error:", err);
    return res.status(500).json({ error: "Failed to create modules" });
  }
});

router.put("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const existing = await Module.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Module not found" });

    const { name, moduleCode, description, clientId, clientIds, isActive } = req.body;
    const requestedClientIds = Array.isArray(clientIds)
      ? [...new Set(clientIds.map(String).filter(Boolean))]
      : clientId !== undefined
      ? clientId
        ? [String(clientId)]
        : []
      : existing.clientIds && existing.clientIds.length > 0
      ? existing.clientIds.map((id) => id.toString())
      : existing.clientId
      ? [existing.clientId.toString()]
      : [];

    const nextName = name !== undefined && String(name).trim() ? String(name).trim() : existing.name;
    const nextCode =
      moduleCode !== undefined
        ? moduleCode
          ? String(moduleCode).trim().toUpperCase()
          : null
        : existing.moduleCode;
    const nextDesc =
      description !== undefined ? (description ? String(description).trim() : null) : existing.description;
    const nextActive = isActive !== undefined ? Boolean(isActive) : existing.isActive;

    const duplicate = await Module.findOne({
      _id: { $ne: existing._id },
      name: {
        $regex: new RegExp(`^${nextName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
      },
    });
    if (duplicate) {
      return res.status(409).json({
        error: `A module named "${nextName}" already exists`,
      });
    }

    const updated = await Module.findByIdAndUpdate(
      req.params.id,
      {
        name: nextName,
        moduleCode: nextCode,
        description: nextDesc,
        clientIds: requestedClientIds,
        clientId: requestedClientIds[0] || null,
        isActive: nextActive,
      },
      { new: true }
    );

    return res.json({ module: updated.toJSON() });
  } catch (err) {
    console.error("Update module error:", err);
    return res.status(500).json({ error: "Failed to update module" });
  }
});

router.delete("/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const mod = await Module.findById(req.params.id);
    if (!mod) return res.status(404).json({ error: "Module not found" });

    const linkedTasks = await Task.countDocuments({ moduleId: req.params.id });
    if (linkedTasks > 0) {
      // Safe deactivation if tasks exist
      mod.isActive = false;
      await mod.save();
      await ProjectClientModule.updateMany({ clientModuleId: mod._id }, { isActive: false });
      return res.json({
        success: true,
        deactivated: true,
        module: mod.toJSON(),
        message: "Module has existing tasks and was deactivated instead of deleted.",
      });
    }

    await Module.deleteOne({ _id: mod._id });
    await ProjectClientModule.deleteMany({ clientModuleId: mod._id });
    return res.json({ success: true, module: mod.toJSON() });
  } catch (err) {
    console.error("Delete module error:", err);
    return res.status(500).json({ error: "Failed to delete module" });
  }
});

module.exports = router;
