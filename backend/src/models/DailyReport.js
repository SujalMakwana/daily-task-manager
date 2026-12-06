const mongoose = require("mongoose");

const dailyReportSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    completedWork: { type: String, default: "", trim: true },
    inProgressWork: { type: String, default: "", trim: true },
    pendingTasks: { type: String, default: "", trim: true },
    challenges: { type: String, default: "", trim: true },
    plannedTomorrow: { type: String, default: "", trim: true },
    totalHours: { type: Number, default: 0, min: 0 },
    autoSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    remarks: { type: String, default: "", trim: true },
    status: { type: String, enum: ["SUBMITTED", "REVIEWED"], default: "SUBMITTED" },
    managerFeedback: { type: String, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    reviewedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.userId) ret.userId = ret.userId.toString();
        if (ret.reviewedBy) ret.reviewedBy = ret.reviewedBy.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

dailyReportSchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("DailyReport", dailyReportSchema);
