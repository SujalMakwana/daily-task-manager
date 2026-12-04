const mongoose = require("mongoose");

const moduleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "Client", default: null },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.clientId && typeof ret.clientId === "object" && ret.clientId._id) {
          ret.clientId = ret.clientId._id.toString();
        } else if (ret.clientId) {
          ret.clientId = ret.clientId.toString();
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

module.exports = mongoose.model("Module", moduleSchema);
