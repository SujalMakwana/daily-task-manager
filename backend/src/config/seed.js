require("dotenv").config();
const bcrypt = require("bcryptjs");
const { connectDb } = require("./db");
const { CLIENT_LIST, MODULE_LIST } = require("./constants");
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
      User.deleteMany({}),
    ]);
  }

  // Ensure one default Admin user exists
  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const adminName = process.env.ADMIN_NAME || "Alex Morgan";
    const adminEmail = (process.env.ADMIN_EMAIL || "alex@acme.org").toLowerCase().trim();
    const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
    const hashedPassword = await bcrypt.hash(adminPassword, 10);

    await User.create({
      name: adminName,
      email: adminEmail,
      password: hashedPassword,
      role: "ADMIN",
      avatarUrl: null,
    });
    console.log(`✓ Created Admin user: ${adminEmail}`);
  }

  // Ensure 36 Clients exist
  const clientCount = await Client.countDocuments();
  if (clientCount === 0) {
    await Client.insertMany(
      CLIENT_LIST.map((name, idx) => ({
        name,
        company: name,
        email: null,
        phone: null,
        isActive: true,
        sortOrder: idx + 1,
      }))
    );
    console.log(`✓ Initialized ${CLIENT_LIST.length} clients`);
  }

  // Ensure 20 Modules exist
  const moduleCount = await Module.countDocuments();
  if (moduleCount === 0) {
    await Module.insertMany(
      MODULE_LIST.map((name, idx) => ({
        name,
        description: `${name} module`,
        clientId: null,
        isActive: true,
        sortOrder: idx + 1,
      }))
    );
    console.log(`✓ Initialized ${MODULE_LIST.length} modules`);
  }
}

if (require.main === module) {
  connectDb()
    .then(() => seedDatabase({ reset: true }))
    .then(() => {
      console.log("✅ MongoDB seed complete (1 Admin, 36 Clients, 20 Modules, 0 Tasks)");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
