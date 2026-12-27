import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";

// Lightweight fallback database for hosts without DATABASE_URL (e.g. Render free tier, 512 MB).
// PGlite (Postgres in WASM) needs ~400 MB on top of Next.js and gets the instance OOM-killed,
// so the no-DATABASE_URL fallback uses Node's built-in SQLite instead. Data is in-memory in production,
// matching the previous in-memory PGlite behaviour.

export type SqliteDb = {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): Record<string, unknown>[];
    run(...params: unknown[]): unknown;
  };
};

const require = createRequire(import.meta.url);

function toSqliteSchema(sqlText: string): string {
  return sqlText
    .replace(/timestamptz/gi, "text")
    .replace(/\bjsonb\b/gi, "text")
    .replace(/default\s+now\(\)/gi, "default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))");
}

function toSqliteQuery(text: string): string {
  return text.replace(/::jsonb/gi, "").replace(/\bnow\(\)/gi, "(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))");
}

function bindable(value: unknown): unknown {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

export async function startSqlite(): Promise<SqliteDb> {
  const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (path: string) => SqliteDb };
  const db = new DatabaseSync(process.env.NODE_ENV === "production" ? ":memory:" : ".olly-fallback.sqlite");
  db.exec("pragma foreign_keys = on");
  db.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set(db.prepare("select name from schema_migrations").all().map((r) => String(r.name)));
  const files = (await readdir("migrations").catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files.filter((f) => !done.has(f))) {
    db.exec(toSqliteSchema(await readFile(`migrations/${file}`, "utf8")));
    db.prepare("insert into schema_migrations (name) values (?)").run(file);
  }
  return db;
}

export function sqliteQuery<T>(db: SqliteDb, text: string, params: unknown[]): T[] {
  // SQLite treats "$1" as a *named* parameter, so rewrite $n placeholders to positional "?".
  const order: number[] = [];
  const converted = toSqliteQuery(text).replace(/\$(\d+)/g, (_m, n: string) => {
    order.push(Number(n) - 1);
    return "?";
  });
  const stmt = db.prepare(converted);
  const bound = (order.length ? order.map((i) => params[i]) : params).map(bindable);
  if (/^\s*(select|with)\b/i.test(text) || /\breturning\b/i.test(text)) {
    return stmt.all(...bound) as T[];
  }
  stmt.run(...bound);
  return [] as T[];
}
