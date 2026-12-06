import { db, pool } from "./index";
import { admins } from "./schema";
import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";

export async function seed() {
  console.log("🌱 Initializing database with default Admin...");

  await db.execute(
    sql`TRUNCATE TABLE activities, comments, time_logs, tasks, modules, clients, users, admins RESTART IDENTITY CASCADE;`
  );

  const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || "admin123", 10);

  await db.insert(admins).values([
    {
      name: process.env.ADMIN_NAME || "Workspace Admin",
      email: (process.env.ADMIN_EMAIL || "admin@company.internal").toLowerCase().trim(),
      password: adminPassword,
      avatarUrl: null,
    },
  ]);

  console.log("✅ Database initialization complete (Default Admin ready)!");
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
