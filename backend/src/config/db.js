const mongoose = require("mongoose");

async function connectDb() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/daily_task_tracker";
  if (mongoose.connection.readyState >= 1) return;
  await mongoose.connect(uri);
  // Migrate legacy module indexes and deduplicate existing modules by name
  try {
    const modulesCol = mongoose.connection.collection("modules");
    const indexes = await modulesCol.indexes();
    for (const legacyName of ["projectId_1_name_1", "clientId_1_name_1"]) {
      if (indexes.some((idx) => idx.name === legacyName)) {
        await modulesCol.dropIndex(legacyName);
        console.log(`✓ Dropped legacy modules.${legacyName} index`);
      }
    }

    // Deduplicate modules that have the same name (case-insensitive) by merging clientIds
    const allMods = await modulesCol.find({}).sort({ createdAt: 1 }).toArray();
    const byName = new Map();
    for (const m of allMods) {
      const key = String(m.name || "").trim().toLowerCase();
      if (!key) continue;
      if (!byName.has(key)) {
        byName.set(key, [m]);
      } else {
        byName.get(key).push(m);
      }
    }

    const pcmCol = mongoose.connection.collection("projectclientmodules");
    const taskCol = mongoose.connection.collection("tasks");
    const empAssignCol = mongoose.connection.collection("employeeassignments");

    for (const [, group] of byName.entries()) {
      const canonical = group[0];
      const mergedClientIds = new Set(
        [
          ...(Array.isArray(canonical.clientIds) ? canonical.clientIds.map(String) : []),
          ...(canonical.clientId ? [String(canonical.clientId)] : []),
        ].filter(Boolean)
      );

      for (let i = 1; i < group.length; i++) {
        const dup = group[i];
        if (Array.isArray(dup.clientIds)) {
          dup.clientIds.forEach((id) => mergedClientIds.add(String(id)));
        }
        if (dup.clientId) mergedClientIds.add(String(dup.clientId));

        // Re-point references from duplicate module to canonical module
        await taskCol.updateMany({ moduleId: dup._id }, { $set: { moduleId: canonical._id } });
        const dupPcms = await pcmCol.find({ clientModuleId: dup._id }).toArray();
        for (const pcm of dupPcms) {
          const existsCanonical = await pcmCol.findOne({
            projectClientId: pcm.projectClientId,
            clientModuleId: canonical._id,
          });
          if (existsCanonical) {
            await empAssignCol.updateMany(
              { projectClientModuleId: pcm._id },
              { $set: { projectClientModuleId: existsCanonical._id, clientModuleId: canonical._id } }
            );
            await pcmCol.deleteOne({ _id: pcm._id });
          } else {
            await empAssignCol.updateMany(
              { projectClientModuleId: pcm._id },
              { $set: { clientModuleId: canonical._id } }
            );
            await pcmCol.updateOne({ _id: pcm._id }, { $set: { clientModuleId: canonical._id } });
          }
        }
        await empAssignCol.updateMany({ clientModuleId: dup._id }, { $set: { clientModuleId: canonical._id } });
        await modulesCol.deleteOne({ _id: dup._id });
      }

      const finalClientIds = [...mergedClientIds].map((id) => new mongoose.Types.ObjectId(id));
      await modulesCol.updateOne(
        { _id: canonical._id },
        { $set: { clientIds: finalClientIds, clientId: finalClientIds[0] || null } }
      );
    }
  } catch (err) {
    console.warn("Module index/dedup migration note:", err.message);
  }
  console.log("✓ Connected to MongoDB");
}

module.exports = { connectDb };
