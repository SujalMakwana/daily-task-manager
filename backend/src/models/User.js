const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["MANAGER", "EMPLOYEE", "MEMBER"], default: "EMPLOYEE" },
    departmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
    designation: { type: String, default: "", trim: true },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    phone: { type: String, default: "", trim: true },
    isActive: { type: Boolean, default: true },
    avatarUrl: { type: String, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.role = ret.role === "MANAGER" ? "MANAGER" : "EMPLOYEE";
        if (ret.departmentId) ret.departmentId = ret.departmentId.toString();
        if (ret.managerId) ret.managerId = ret.managerId.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("User", userSchema);
