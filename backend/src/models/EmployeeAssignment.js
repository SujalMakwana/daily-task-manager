const mongoose = require("mongoose");

const employeeAssignmentSchema = new mongoose.Schema(
  {
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    projectClientId: { type: mongoose.Schema.Types.ObjectId, ref: "ProjectClient", required: true },
    projectClientModuleId: { type: mongoose.Schema.Types.ObjectId, ref: "ProjectClientModule", required: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    clientModuleId: { type: mongoose.Schema.Types.ObjectId, ref: "Module", required: true },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    assignedDate: { type: String, required: true }, // YYYY-MM-DD
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.employeeId) ret.employeeId = ret.employeeId.toString();
        if (ret.projectId) ret.projectId = ret.projectId.toString();
        if (ret.projectClientId) ret.projectClientId = ret.projectClientId.toString();
        if (ret.projectClientModuleId) ret.projectClientModuleId = ret.projectClientModuleId.toString();
        if (ret.clientId) ret.clientId = ret.clientId.toString();
        if (ret.clientModuleId) ret.clientModuleId = ret.clientModuleId.toString();
        if (ret.assignedBy) ret.assignedBy = ret.assignedBy.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

employeeAssignmentSchema.index({ employeeId: 1, projectClientModuleId: 1 }, { unique: true });

module.exports = mongoose.model("EmployeeAssignment", employeeAssignmentSchema);
