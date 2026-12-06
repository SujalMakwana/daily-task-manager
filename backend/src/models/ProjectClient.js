const mongoose = require("mongoose");

const projectClientSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.projectId) ret.projectId = ret.projectId.toString();
        if (ret.clientId) ret.clientId = ret.clientId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

projectClientSchema.index({ projectId: 1, clientId: 1 }, { unique: true });

module.exports = mongoose.model("ProjectClient", projectClientSchema);
