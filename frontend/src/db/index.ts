import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { localDb } from "./local-db";

const databaseUrl = process.env.DATABASE_URL;
const useLocalDb = !databaseUrl || databaseUrl.startsWith("local://");

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool = useLocalDb
  ? (null as unknown as Pool)
  : (globalForDb.__arenaNextJsPostgresqlPool ??
      new Pool({
        connectionString: databaseUrl,
      }));

if (!useLocalDb && process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = (useLocalDb
  ? localDb
  : drizzle(pool, { schema })) as ReturnType<typeof drizzle<typeof schema>>;
