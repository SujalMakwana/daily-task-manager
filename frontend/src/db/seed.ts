import { db, pool } from "./index";
import { users, clients, modules } from "./schema";
import { CLIENT_LIST, MODULE_LIST } from "../lib/constants";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";

export async function seed() {
  console.log("🌱 Initializing database with client & module lists (empty tasks)...");

  // Clear existing data safely
  await db.execute(
    sql`TRUNCATE TABLE activities, comments, time_logs, tasks, modules, clients, users RESTART IDENTITY CASCADE;`
  );

  // Hash passwords
  const adminPassword = await bcrypt.hash("admin123", 10);
  const memberPassword = await bcrypt.hash("password123", 10);

  // 1. Create Default Users (no sample tasks)
  await db.insert(users).values([
    {
      name: "Alex Morgan",
      email: "alex@acme.org",
      password: adminPassword,
      role: "ADMIN",
      avatarUrl: null,
    },
    {
      name: "Sarah Chen",
      email: "sarah@acme.org",
      password: memberPassword,
      role: "MEMBER",
      avatarUrl: null,
    },
  ]);

  // 2. Create exact 36 Clients from user's list
  await db.insert(clients).values(
    CLIENT_LIST.map((name) => ({
      name,
      company: name,
      email: null,
      phone: null,
      isActive: true,
    }))
  );

  // 3. Create exact 20 Modules from user's list
  await db.insert(modules).values(
    MODULE_LIST.map((name) => ({
      name,
      description: `${name} module`,
      clientId: null,
      isActive: true,
    }))
  );

  console.log("✅ Initialized 36 clients, 20 modules, and 0 tasks (empty)!");
}

if (require.main === module) {
  seed()
    .then(() => {
      if (pool) return pool.end();
    })
    .catch((err) => {
      console.error("Seed error:", err);
      process.exit(1);
    });
}
