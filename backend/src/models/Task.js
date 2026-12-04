const mongoose = require("mongoose");
const { STATUS_LIST, DEPLOY_LIST } = require("../config/constants");

const taskSchema = new mongoose.Schema(
  {
    taskKey: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    date: { type: String, required: true }, // YYYY-MM-DD
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", required: true },
    moduleId: { type: mongoose.Schema.Types.ObjectId, ref: "Module", default: null },
    assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    status: { type: String, enum: STATUS_LIST, default: "Pending" },
    deploy: { type: String, enum: [...DEPLOY_LIST, null], default: null },
    priority: { type: String, enum: ["LOW", "MEDIUM", "HIGH", "URGENT"], default: "MEDIUM" },
    issueType: { type: String, enum: ["TASK", "BUG", "STORY", "IMPROVEMENT"], default: "TASK" },
    storyPoints: { type: Number, default: null },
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
        if (ret.moduleId) ret.moduleId = ret.moduleId.toString();
        if (ret.assigneeId) ret.assigneeId = ret.assigneeId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("Task", taskSchema);
