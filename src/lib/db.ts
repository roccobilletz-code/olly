import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { sqliteQuery, startSqlite } from "./sqlite-fallback";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis as unknown as { dbPool?: pg.Pool; dbLocal?: Promise<Awaited<ReturnType<typeof startSqlite>>> };

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  const building =
    process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  cache.dbLocal ??= startSqlite().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return sqliteQuery<T>((await cache.dbLocal)!, text, params);
}

