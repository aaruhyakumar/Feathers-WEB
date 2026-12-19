import fs from "fs";
import os from "os";
import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

export type AppDb = NodePgDatabase<typeof schema>;
export type DbDriver = "postgres" | "pglite";

interface DbState {
  db: AppDb;
  driver: DbDriver;
  pool?: Pool;
  dataDir?: string;
  execSql: (sqlText: string) => Promise<void>;
  close: () => Promise<void>;
  readyPromise: Promise<void> | null;
}

const globalForDb = globalThis as unknown as {
  __feathersDbState?: DbState;
  __feathersDbHooked?: boolean;
};

/**
 * Ensures explicit TLS certificate validation (sslmode=verify-full) on remote
 * Postgres URLs while preserving channel_binding and avoiding pg@9 alias warnings.
 */
export function normalizePostgresUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    const parsed = new URL(trimmed);
    const isLocal =
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1";
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    const hasLibpqCompat = parsed.searchParams.get("uselibpqcompat") === "true";
    if (
      !isLocal &&
      !hasLibpqCompat &&
      (!sslMode || sslMode === "require" || sslMode === "prefer" || sslMode === "verify-ca")
    ) {
      parsed.searchParams.set("sslmode", "verify-full");
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function resolveDbDriver(): DbDriver {
  const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();
  const isProd = nodeEnv === "production";
  const explicit = process.env.DB_DRIVER?.trim().toLowerCase();
  const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());

  if (explicit === "pglite") {
    if (isProd) {
      throw new Error("CRITICAL: DB_DRIVER=pglite is forbidden in production.");
    }
    return "pglite";
  }

  if (explicit === "postgres" || explicit === "neon") {
    if (!hasDatabaseUrl) {
      throw new Error(
        `CRITICAL: DB_DRIVER=${explicit} requires DATABASE_URL. Silent fallback to PGlite is disabled.`
      );
    }
    return "postgres";
  }

  if (explicit && explicit !== "") {
    throw new Error(
      `Invalid DB_DRIVER="${explicit}". Expected "postgres" or "pglite".`
    );
  }

  if (isProd) {
    if (!hasDatabaseUrl) {
      throw new Error(
        "CRITICAL: Production requires DATABASE_URL. PGlite fallback is disabled in production."
      );
    }
    return "postgres";
  }

  return hasDatabaseUrl ? "postgres" : "pglite";
}

function createDbState(): DbState {
  const driver = resolveDbDriver();
  const isProd = (process.env.NODE_ENV || "development").trim().toLowerCase() === "production";

  if (driver === "postgres") {
    const rawUrl = process.env.DATABASE_URL?.trim();
    if (!rawUrl) {
      throw new Error(
        "CRITICAL: DATABASE_URL is required when Postgres driver is selected."
      );
    }
    const connectionString = normalizePostgresUrl(rawUrl);
    const parsedMax = Number(process.env.PG_POOL_MAX);
    const max =
      Number.isInteger(parsedMax) && parsedMax > 0 && parsedMax <= 50
        ? parsedMax
        : isProd
        ? 5
        : 10;

    const pool = new Pool({
      connectionString,
      max,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      allowExitOnIdle: true,
    });
    pool.on("error", (err) => {
      console.error("[db] Idle PostgreSQL pool error:", err.message);
    });

    const db = drizzlePg(pool, { schema });
    const state: DbState = {
      db,
      driver: "postgres",
      pool,
      execSql: async (sqlText: string) => {
        await pool.query(sqlText);
      },
      close: async () => {
        await pool.end().catch(() => {});
      },
      readyPromise: null,
    };

    if (!globalForDb.__feathersDbHooked && typeof process !== "undefined") {
      globalForDb.__feathersDbHooked = true;
      const shutdown = () => {
        void globalForDb.__feathersDbState?.close();
      };
      process.once("SIGTERM", shutdown);
      process.once("SIGINT", shutdown);
    }

    return state;
  }

  let dataDir =
    process.env.PGLITE_DATA_DIR?.trim() ||
    path.join(process.cwd(), ".data", "feathers-pg");
  try {
    fs.mkdirSync(dataDir, { recursive: true });
  } catch {
    dataDir = path.join(os.tmpdir(), "feathers-pg");
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema }) as unknown as AppDb;

  const state: DbState = {
    db,
    driver: "pglite",
    dataDir,
    execSql: async (sqlText: string) => {
      await client.exec(sqlText);
    },
    close: async () => {
      await client.close().catch(() => {});
    },
    readyPromise: null,
  };

  if (!globalForDb.__feathersDbHooked && typeof process !== "undefined") {
    globalForDb.__feathersDbHooked = true;
    const shutdown = () => {
      void globalForDb.__feathersDbState?.close();
    };
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  }

  return state;
}

export function resetCorruptedPgliteState(): DbState {
  const prev = globalForDb.__feathersDbState;
  if (prev?.driver === "postgres") {
    throw new Error("resetCorruptedPgliteState cannot be called on a PostgreSQL connection.");
  }
  const dir = prev?.dataDir || path.join(process.cwd(), ".data", "feathers-pg");
  if (fs.existsSync(/*turbopackIgnore: true*/ dir)) {
    fs.rmSync(/*turbopackIgnore: true*/ dir, { recursive: true, force: true });
  }
  globalForDb.__feathersDbState = createDbState();
  return globalForDb.__feathersDbState;
}

export function getDbState(): DbState {
  if (!globalForDb.__feathersDbState) {
    globalForDb.__feathersDbState = createDbState();
  }
  return globalForDb.__feathersDbState;
}

export function getDb(): AppDb {
  return getDbState().db;
}

export function getDbDriver(): DbDriver {
  return getDbState().driver;
}

export { schema };
