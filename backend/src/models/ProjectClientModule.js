const mongoose = require("mongoose");

const projectClientModuleSchema = new mongoose.Schema(
  {
    projectClientId: { type: mongoose.Schema.Types.ObjectId, ref: "ProjectClient", required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    clientModuleId: { type: mongoose.Schema.Types.ObjectId, ref: "Module", required: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.projectClientId) ret.projectClientId = ret.projectClientId.toString();
        if (ret.projectId) ret.projectId = ret.projectId.toString();
        if (ret.clientId) ret.clientId = ret.clientId.toString();
        if (ret.clientModuleId) ret.clientModuleId = ret.clientModuleId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectClientModuleSchema.index({ projectClientId: 1, clientModuleId: 1 }, { unique: true });

module.exports = mongoose.model("ProjectClientModule", projectClientModuleSchema);
