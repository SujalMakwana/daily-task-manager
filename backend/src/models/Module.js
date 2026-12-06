const mongoose = require("mongoose");

const moduleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    moduleCode: { type: String, default: null, trim: true },
    description: { type: String, default: null },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", default: null },
    clientIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Client" }], default: [] },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null }, // legacy optional
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        const rawIds = Array.isArray(ret.clientIds) ? ret.clientIds.map((id) => id.toString()) : [];
        let legacyCid = null;
        if (ret.clientId && typeof ret.clientId === "object" && ret.clientId._id) {
          legacyCid = ret.clientId._id.toString();
        } else if (ret.clientId) {
          legacyCid = ret.clientId.toString();
        }
        if (legacyCid && !rawIds.includes(legacyCid)) {
          rawIds.unshift(legacyCid);
        }
        ret.clientIds = [...new Set(rawIds)];
        ret.clientId = ret.clientIds[0] || null;
        if (ret.projectId && typeof ret.projectId === "object" && ret.projectId._id) {
          ret.projectId = ret.projectId._id.toString();
        } else if (ret.projectId) {
          ret.projectId = ret.projectId.toString();
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

moduleSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

module.exports = mongoose.model("Module", moduleSchema);
