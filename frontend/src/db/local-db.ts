import fs from "fs";
import path from "path";
import { getTableName, SQL } from "drizzle-orm";
import * as schema from "./schema";

type TableName = "admins" | "users" | "clients" | "modules" | "tasks" | "time_logs" | "comments" | "activities";

interface StoreData {
  nextIds: Record<TableName, number>;
  tables: Record<TableName, Record<string, unknown>[]>;
}

const ALL_TABLES: TableName[] = [
  "admins",
  "users",
  "clients",
  "modules",
  "tasks",
  "time_logs",
  "comments",
  "activities",
];

const SCHEMA_TABLES = {
  admins: schema.admins,
  users: schema.users,
  clients: schema.clients,
  modules: schema.modules,
  tasks: schema.tasks,
  time_logs: schema.timeLogs,
  comments: schema.comments,
  activities: schema.activities,
} as const;

const DATE_FIELDS = new Set(["createdAt", "updatedAt", "timerStartedAt"]);

function createEmptyStore(): StoreData {
  return {
    nextIds: {
      admins: 1,
      users: 1,
      clients: 1,
      modules: 1,
      tasks: 1,
      time_logs: 1,
      comments: 1,
      activities: 1,
    },
    tables: {
      admins: [],
      users: [],
      clients: [],
      modules: [],
      tasks: [],
      time_logs: [],
      comments: [],
      activities: [],
    },
  };
}

function getDbFilePath(): string {
  const url = process.env.DATABASE_URL || "local://.data/db.json";
  const rel = url.startsWith("local://") ? url.slice("local://".length) : ".data/db.json";
  return path.isAbsolute(rel) ? rel : path.join(process.cwd(), rel);
}

// Build SQL column name -> JS property key map for each table
const colMaps: Record<string, Map<string, string>> = {};
for (const [tableName, tableObj] of Object.entries(SCHEMA_TABLES)) {
  const map = new Map<string, string>();
  for (const [propKey, col] of Object.entries(tableObj)) {
    if (col && typeof col === "object" && "name" in col && typeof (col as { name: unknown }).name === "string") {
      map.set((col as { name: string }).name, propKey);
    }
  }
  colMaps[tableName] = map;
}

function resolvePropKey(tableName: string, col: unknown): string | null {
  if (!col || typeof col !== "object") return null;
  const name = (col as { name?: string }).name;
  if (!name) return null;
  return colMaps[tableName]?.get(name) ?? name;
}

interface ParsedCondition {
  propKey: string;
  value: unknown;
}

function parseCondition(tableName: string, cond: unknown): ParsedCondition[] {
  if (!cond || typeof cond !== "object") return [];
  const sqlObj = cond as { queryChunks?: unknown[] };
  if (!Array.isArray(sqlObj.queryChunks)) return [];

  const chunks = sqlObj.queryChunks;
  // Direct eq(col, val): [StringChunk(""), Column, StringChunk(" = "), Param(val), StringChunk("")]
  let colName: string | null = null;
  let paramVal: unknown = undefined;
  let hasParam = false;

  for (const chunk of chunks) {
    if (!chunk || typeof chunk !== "object") continue;
    const c = chunk as Record<string, unknown>;
    if ("name" in c && typeof c.name === "string" && "table" in c) {
      colName = colMaps[tableName]?.get(c.name) ?? c.name;
    } else if ("value" in c && "encoder" in c) {
      paramVal = c.value;
      hasParam = true;
    }
  }

  if (colName && hasParam) {
    return [{ propKey: colName, value: paramVal }];
  }

  // Fallback for nested and(...)
  const results: ParsedCondition[] = [];
  for (const chunk of chunks) {
    if (chunk && typeof chunk === "object" && "queryChunks" in chunk) {
      results.push(...parseCondition(tableName, chunk));
    }
  }
  return results;
}

function parseOrderBy(tableName: string, orderExpr: unknown): { propKey: string; direction: "asc" | "desc" } | null {
  if (!orderExpr || typeof orderExpr !== "object") return null;
  const sqlObj = orderExpr as { queryChunks?: unknown[] };
  if (!Array.isArray(sqlObj.queryChunks)) return null;

  let propKey: string | null = null;
  let direction: "asc" | "desc" = "asc";

  for (const chunk of sqlObj.queryChunks) {
    if (!chunk || typeof chunk !== "object") continue;
    const c = chunk as Record<string, unknown>;
    if ("name" in c && typeof c.name === "string" && "table" in c) {
      propKey = colMaps[tableName]?.get(c.name) ?? c.name;
    } else if ("value" in c && Array.isArray(c.value)) {
      const text = c.value.join("").toLowerCase();
      if (text.includes("desc")) direction = "desc";
      else if (text.includes("asc")) direction = "asc";
    }
  }

  return propKey ? { propKey, direction } : null;
}

function reviveRow(row: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...row };
  for (const key of DATE_FIELDS) {
    if (typeof copy[key] === "string") {
      copy[key] = new Date(copy[key] as string);
    }
  }
  return copy;
}

function applyDefaults(tableName: TableName, row: Record<string, unknown>): Record<string, unknown> {
  const now = new Date();
  const base: Record<string, unknown> = { ...row };

  if (base.createdAt === undefined) base.createdAt = now;
  if (tableName === "tasks") {
    if (base.updatedAt === undefined) base.updatedAt = now;
    if (base.status === undefined) base.status = "Pending";
    if (base.deploy === undefined) base.deploy = null;
    if (base.priority === undefined) base.priority = "MEDIUM";
    if (base.issueType === undefined) base.issueType = "TASK";
    if (base.storyPoints === undefined) base.storyPoints = null;
    if (base.totalMinutes === undefined) base.totalMinutes = 0;
    if (base.isTimerRunning === undefined) base.isTimerRunning = false;
  } else if (tableName === "users") {
    if (base.role === undefined) base.role = "MEMBER";
    if (base.avatarUrl === undefined) base.avatarUrl = null;
  } else if (tableName === "clients" || tableName === "modules") {
    if (base.isActive === undefined) base.isActive = true;
  } else if (tableName === "time_logs") {
    if (base.minutes === undefined) base.minutes = 0;
  }

  return base;
}

const globalForLocalDb = globalThis as typeof globalThis & {
  __localStoreCache?: StoreData;
  __localStoreSeedPromise?: Promise<void> | null;
  __localStoreSeeding?: boolean;
};

function readStoreFromDisk(): StoreData {
  if (globalForLocalDb.__localStoreCache) {
    return globalForLocalDb.__localStoreCache;
  }

  const filePath = getDbFilePath();
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(raw) as StoreData;
      const store = createEmptyStore();
      for (const t of ALL_TABLES) {
        if (parsed.nextIds?.[t]) store.nextIds[t] = parsed.nextIds[t];
        if (Array.isArray(parsed.tables?.[t])) {
          store.tables[t] = parsed.tables[t].map(reviveRow);
        }
      }
      globalForLocalDb.__localStoreCache = store;
      return store;
    } catch {
      // Fall through to empty store
    }
  }

  const empty = createEmptyStore();
  globalForLocalDb.__localStoreCache = empty;
  return empty;
}

function writeStoreToDisk(store: StoreData) {
  globalForLocalDb.__localStoreCache = store;
  const filePath = getDbFilePath();
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(store, null, 2), "utf-8");
}

async function ensureSeeded(): Promise<StoreData> {
  const store = readStoreFromDisk();
  if (globalForLocalDb.__localStoreSeeding) {
    return store;
  }

  const filePath = getDbFilePath();
  if (!fs.existsSync(filePath) && store.tables.users.length === 0) {
    if (!globalForLocalDb.__localStoreSeedPromise) {
      globalForLocalDb.__localStoreSeeding = true;
      globalForLocalDb.__localStoreSeedPromise = (async () => {
        try {
          const { seed } = await import("./seed");
          await seed();
        } finally {
          globalForLocalDb.__localStoreSeeding = false;
          globalForLocalDb.__localStoreSeedPromise = null;
        }
      })();
    }
    await globalForLocalDb.__localStoreSeedPromise;
    return readStoreFromDisk();
  }
  return store;
}

function makeSelectBuilder(projection?: Record<string, unknown>) {
  return {
    from(table: unknown) {
      const tableName = getTableName(table as Parameters<typeof getTableName>[0]) as TableName;
      let whereCond: unknown = null;
      let orderExpr: unknown = null;
      let limitCount: number | null = null;

      const executeSelect = async () => {
        const store = await ensureSeeded();
        let rows = (store.tables[tableName] || []).map(reviveRow);

        if (whereCond) {
          const conditions = parseCondition(tableName, whereCond);
          if (conditions.length > 0) {
            rows = rows.filter((row) =>
              conditions.every((c) => row[c.propKey] === c.value)
            );
          }
        }

        if (orderExpr) {
          const order = parseOrderBy(tableName, orderExpr);
          if (order) {
            rows.sort((a, b) => {
              const av = a[order.propKey];
              const bv = b[order.propKey];
              const aVal = av instanceof Date ? av.getTime() : av;
              const bVal = bv instanceof Date ? bv.getTime() : bv;
              if (aVal === bVal) return 0;
              if (aVal == null) return 1;
              if (bVal == null) return -1;
              const cmp = aVal < bVal ? -1 : 1;
              return order.direction === "desc" ? -cmp : cmp;
            });
          }
        }

        if (limitCount !== null) {
          rows = rows.slice(0, limitCount);
        }

        if (projection) {
          return rows.map((row) => {
            const out: Record<string, unknown> = {};
            for (const [alias, col] of Object.entries(projection)) {
              const propKey = resolvePropKey(tableName, col);
              if (propKey) out[alias] = row[propKey];
            }
            return out;
          });
        }

        return rows;
      };

      const builder = {
        where(cond: unknown) {
          whereCond = cond;
          return builder;
        },
        orderBy(expr: unknown) {
          orderExpr = expr;
          return builder;
        },
        limit(n: number) {
          limitCount = n;
          return builder;
        },
        then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
          return executeSelect().then(onFulfilled, onRejected);
        },
      };

      return builder;
    },
  };
}

function cascadeDeleteTasks(store: StoreData, taskIds: Set<number>) {
  if (taskIds.size === 0) return;
  store.tables.time_logs = store.tables.time_logs.filter((l) => !taskIds.has(l.taskId as number));
  store.tables.comments = store.tables.comments.filter((c) => !taskIds.has(c.taskId as number));
  store.tables.activities = store.tables.activities.filter((a) => !taskIds.has(a.taskId as number));
}

export const localDb = {
  select(projection?: Record<string, unknown>) {
    return makeSelectBuilder(projection);
  },

  insert(table: unknown) {
    const tableName = getTableName(table as Parameters<typeof getTableName>[0]) as TableName;
    return {
      values(input: Record<string, unknown> | Record<string, unknown>[]) {
        const executeInsert = async () => {
          const store = await ensureSeeded();
          const items = Array.isArray(input) ? input : [input];
          const inserted: Record<string, unknown>[] = [];

          for (const item of items) {
            const id = store.nextIds[tableName]++;
            const row = applyDefaults(tableName, { ...item, id });
            store.tables[tableName].push(row);
            inserted.push(reviveRow(row));
          }

          writeStoreToDisk(store);
          return inserted;
        };

        return {
          returning() {
            return executeInsert();
          },
          then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
            return executeInsert().then(onFulfilled, onRejected);
          },
        };
      },
    };
  },

  update(table: unknown) {
    const tableName = getTableName(table as Parameters<typeof getTableName>[0]) as TableName;
    return {
      set(updates: Record<string, unknown>) {
        let whereCond: unknown = null;
        const executeUpdate = async () => {
          const store = await ensureSeeded();
          const conditions = whereCond ? parseCondition(tableName, whereCond) : [];
          const updatedRows: Record<string, unknown>[] = [];

          store.tables[tableName] = store.tables[tableName].map((row) => {
            const matches =
              conditions.length === 0 ||
              conditions.every((c) => row[c.propKey] === c.value);
            if (!matches) return row;
            const next = { ...row, ...updates };
            if (tableName === "tasks" && updates.updatedAt === undefined) {
              next.updatedAt = new Date();
            }
            updatedRows.push(reviveRow(next));
            return next;
          });

          writeStoreToDisk(store);
          return updatedRows;
        };

        const builder = {
          where(cond: unknown) {
            whereCond = cond;
            return builder;
          },
          returning() {
            return executeUpdate();
          },
          then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
            return executeUpdate().then(onFulfilled, onRejected);
          },
        };
        return builder;
      },
    };
  },

  delete(table: unknown) {
    const tableName = getTableName(table as Parameters<typeof getTableName>[0]) as TableName;
    let whereCond: unknown = null;

    const executeDelete = async () => {
      const store = await ensureSeeded();
      const conditions = whereCond ? parseCondition(tableName, whereCond) : [];
      const deletedRows: Record<string, unknown>[] = [];
      const remaining: Record<string, unknown>[] = [];

      for (const row of store.tables[tableName]) {
        const matches =
          conditions.length === 0 ||
          conditions.every((c) => row[c.propKey] === c.value);
        if (matches) {
          deletedRows.push(reviveRow(row));
        } else {
          remaining.push(row);
        }
      }

      store.tables[tableName] = remaining;

      // Handle foreign key cascades
      const deletedIds = new Set(deletedRows.map((r) => r.id as number));
      if (deletedIds.size > 0) {
        if (tableName === "clients") {
          store.tables.modules = store.tables.modules.filter((m) => !deletedIds.has(m.clientId as number));
          const removedTaskIds = new Set(
            store.tables.tasks
              .filter((t) => deletedIds.has(t.clientId as number))
              .map((t) => t.id as number)
          );
          store.tables.tasks = store.tables.tasks.filter((t) => !deletedIds.has(t.clientId as number));
          cascadeDeleteTasks(store, removedTaskIds);
        } else if (tableName === "modules") {
          store.tables.tasks = store.tables.tasks.map((t) =>
            deletedIds.has(t.moduleId as number) ? { ...t, moduleId: null } : t
          );
        } else if (tableName === "tasks") {
          cascadeDeleteTasks(store, deletedIds);
        } else if (tableName === "users") {
          store.tables.tasks = store.tables.tasks.map((t) =>
            deletedIds.has(t.assigneeId as number) ? { ...t, assigneeId: null } : t
          );
          store.tables.comments = store.tables.comments.filter((c) => !deletedIds.has(c.userId as number));
          store.tables.activities = store.tables.activities.map((a) =>
            deletedIds.has(a.userId as number) ? { ...a, userId: null } : a
          );
        }
      }

      writeStoreToDisk(store);
      return deletedRows;
    };

    const builder = {
      where(cond: unknown) {
        whereCond = cond;
        return builder;
      },
      returning() {
        return executeDelete();
      },
      then(onFulfilled: (val: unknown) => unknown, onRejected?: (err: unknown) => unknown) {
        return executeDelete().then(onFulfilled, onRejected);
      },
    };

    return builder;
  },

  async execute(sqlExpr: SQL) {
    const chunks = (sqlExpr as unknown as { queryChunks?: { value?: string[] }[] })?.queryChunks || [];
    const text = chunks
      .map((c) => (Array.isArray(c?.value) ? c.value.join("") : ""))
      .join(" ")
      .toLowerCase();

    if (text.includes("truncate")) {
      const empty = createEmptyStore();
      writeStoreToDisk(empty);
      return [];
    }

    await ensureSeeded();
    return [{ ok: 1 }];
  },
};
