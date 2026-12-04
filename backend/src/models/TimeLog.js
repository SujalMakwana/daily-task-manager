const mongoose = require("mongoose");

const timeLogSchema = new mongoose.Schema(
  {
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, default: null },
    minutes: { type: Number, default: 0 },
    note: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.taskId) ret.taskId = ret.taskId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("TimeLog", timeLogSchema);
