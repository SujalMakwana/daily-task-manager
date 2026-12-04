const mongoose = require("mongoose");

async function connectDb() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/daily_task_tracker";
  if (mongoose.connection.readyState >= 1) return;
  await mongoose.connect(uri);
  console.log("✓ Connected to MongoDB");
}

module.exports = { connectDb };
