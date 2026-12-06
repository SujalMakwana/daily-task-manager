const mongoose = require("mongoose");
const { PROJECT_STATUS_LIST } = require("../config/constants");

const projectSchema = new mongoose.Schema(
  {
    projectKey: { type: String, required: true, unique: true }, // e.g. PRJ-001
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", default: null },
    managerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    teamMemberIds: [{ type: mongoose.Schema.Types.ObjectId }],
    startDate: { type: String, default: null }, // YYYY-MM-DD
    deadline: { type: String, default: null }, // YYYY-MM-DD
    priority: { type: String, enum: ["LOW", "MEDIUM", "HIGH", "URGENT"], default: "MEDIUM" },
    status: {
      type: String,
      enum: PROJECT_STATUS_LIST,
      default: "Planning",
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.clientId) ret.clientId = ret.clientId.toString();
        if (ret.managerId) ret.managerId = ret.managerId.toString();
        if (ret.createdBy) ret.createdBy = ret.createdBy.toString();
        ret.teamMemberIds = (ret.teamMemberIds || []).map((id) => id.toString());
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("Project", projectSchema);
