import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as pgSchema from "../drizzle/pgSchema";

let _pgPool: Pool | null = null;
let _pgDb: ReturnType<typeof drizzle<typeof pgSchema>> | null = null;

export function getSupabaseConnectionString(): string | null {
  return (
    process.env.SUPA_POSTGRES_URL_NON_POOLING ||
    process.env.SUPA_POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    null
  );
}

export async function getSupabaseDb() {
  const rawConn = getSupabaseConnectionString();
  if (!rawConn) return null;

  // Strip sslmode from query string so pg respects ssl: { rejectUnauthorized: false } for Supabase pooler/CA
  let cleanConn = rawConn;
  try {
    const parsed = new URL(rawConn);
    parsed.searchParams.delete("sslmode");
    parsed.searchParams.delete("supa");
    cleanConn = parsed.toString();
  } catch {
    // Use rawConn if URL parsing fails
  }

  if (!_pgPool) {
    _pgPool = new Pool({
      connectionString: cleanConn,
      ssl: rawConn.includes("supabase") ? { rejectUnauthorized: false } : undefined,
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }

  if (!_pgDb) {
    _pgDb = drizzle(_pgPool, { schema: pgSchema });
  }

  return { db: _pgDb, pool: _pgPool };
}

export async function ensureSupabaseSchema(pool: Pool): Promise<void> {
  const migrationsDir = path.resolve(process.cwd(), "backend", "supabase", "migrations");
  if (!fs.existsSync(migrationsDir)) return;
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");
    await pool.query(sql);
  }
}
