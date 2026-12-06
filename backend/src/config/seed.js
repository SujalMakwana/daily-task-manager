require("dotenv").config();
const bcrypt = require("bcryptjs");
const { connectDb } = require("./db");
const Admin = require("../models/Admin");
const User = require("../models/User");
const Client = require("../models/Client");
const Module = require("../models/Module");
const Task = require("../models/Task");
const TimeLog = require("../models/TimeLog");
const Comment = require("../models/Comment");
const Activity = require("../models/Activity");

async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      Activity.deleteMany({}),
      Comment.deleteMany({}),
      TimeLog.deleteMany({}),
      Task.deleteMany({}),
      Module.deleteMany({}),
      Client.deleteMany({}),
      Admin.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  // Ensure one default Admin exists in Admin table (using .env credentials)
  const adminCount = await Admin.countDocuments();
  if (adminCount === 0) {
    const adminName = process.env.ADMIN_NAME;
    const adminEmail = (process.env.ADMIN_EMAIL).toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD;
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    await Admin.create({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      avatarUrl: null,
    });
    console.log(`✓ Created Admin user in Admin table: ${adminEmail}`);
  }
}

if (require.main === module) {
  connectDb()
    .then(() => seedDatabase({ reset: true }))
    .then(() => {
      console.log("✅ MongoDB initialization complete (Default Admin ready)");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
