require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const { connectDb } = require("./config/db");
const { seedDatabase } = require("./config/seed");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const clientRoutes = require("./routes/clients");
const moduleRoutes = require("./routes/modules");
const taskRoutes = require("./routes/tasks");
const reportRoutes = require("./routes/reports");
const seedRoutes = require("./routes/seed");
const departmentRoutes = require("./routes/departments");
const projectRoutes = require("./routes/projects");
const assignmentRoutes = require("./routes/assignments");
const dailyReportRoutes = require("./routes/dailyReports");
const notificationRoutes = require("./routes/notifications");
const auditRoutes = require("./routes/audit");
const uploadRoutes = require("./routes/uploads");

const app = express();
const PORT = process.env.PORT || 5000;

app.set("trust proxy", 1);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.json({ ok: dbReady, database: "mongodb" });
});

app.use("/api/auth", authRoutes);
app.use("/api", userRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/modules", moduleRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/seed", seedRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/daily-reports", dailyReportRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api", auditRoutes);

async function start() {
  await connectDb();
  await seedDatabase({ reset: false });
  app.listen(PORT, () => {
    console.log(`🚀 Node.js + MongoDB backend running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start backend server:", err);
  process.exit(1);
});
