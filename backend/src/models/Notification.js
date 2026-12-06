const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: {
      type: String,
      enum: [
        "TASK_ASSIGNED",
        "DEADLINE",
        "OVERDUE",
        "MANAGER_COMMENT",
        "TASK_APPROVED",
        "TASK_REJECTED",
        "REPORT_REMINDER",
        "SYSTEM",
      ],
      default: "SYSTEM",
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: "/tasks" },
    isRead: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.userId) ret.userId = ret.userId.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("Notification", notificationSchema);
