const mongoose = require("mongoose");
const { STATUS_LIST } = require("../config/constants");

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    fromStatus: { type: String, default: null },
    toStatus: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    changedByName: { type: String, default: "System" },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    taskKey: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    date: { type: String, required: true }, // Assigned date YYYY-MM-DD
    startDate: { type: String, default: null }, // Start date YYYY-MM-DD
    dueDate: { type: String, default: null }, // Due date YYYY-MM-DD
    completedAt: { type: Date, default: null },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", default: null },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    projectClientId: { type: mongoose.Schema.Types.ObjectId, ref: "ProjectClient", default: null },
    moduleId: { type: mongoose.Schema.Types.ObjectId, ref: "Module", default: null },
    projectClientModuleId: { type: mongoose.Schema.Types.ObjectId, ref: "ProjectClientModule", default: null },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    status: { type: String, enum: STATUS_LIST, default: "Pending" },
    statusHistory: { type: [statusHistorySchema], default: [] },
    deploy: { type: String, default: null },
    priority: { type: String, enum: ["LOW", "MEDIUM", "HIGH", "URGENT"], default: "MEDIUM" },
    issueType: { type: String, enum: ["TASK", "BUG", "STORY", "IMPROVEMENT"], default: "TASK" },
    storyPoints: { type: Number, default: null },
    estimatedHours: { type: Number, default: 0, min: 0 },
    actualHours: { type: Number, default: 0, min: 0 },
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    employeeRemarks: { type: String, default: null },
    managerComments: { type: String, default: null },
    attachments: { type: [attachmentSchema], default: [] },
    startTime: { type: String, default: null },
    endTime: { type: String, default: null },
    totalMinutes: { type: Number, default: 0 },
    isTimerRunning: { type: Boolean, default: false },
    timerStartedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.clientId) ret.clientId = ret.clientId.toString();
        if (ret.projectId) ret.projectId = ret.projectId.toString();
        if (ret.projectClientId) ret.projectClientId = ret.projectClientId.toString();
        if (ret.moduleId) ret.moduleId = ret.moduleId.toString();
        if (ret.projectClientModuleId) ret.projectClientModuleId = ret.projectClientModuleId.toString();
        if (ret.departmentId) ret.departmentId = ret.departmentId.toString();
        if (ret.assigneeId) ret.assigneeId = ret.assigneeId.toString();
        if (ret.assignedBy) ret.assignedBy = ret.assignedBy.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("Task", taskSchema);
