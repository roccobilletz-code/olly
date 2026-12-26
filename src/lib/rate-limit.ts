import { sql } from "./db";

export async function hitRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const now = new Date();
  const rows = await sql<{ count: number; window_start: string }>(
    "select count, window_start from rate_limits where key = $1",
    [key],
  );
  const row = rows[0];
  if (!row || now.getTime() - new Date(row.window_start).getTime() > windowMs) {
    await sql(
      `insert into rate_limits (key, count, window_start) values ($1, 1, $2)
       on conflict (key) do update set count = 1, window_start = excluded.window_start`,
      [key, now.toISOString()],
    );
    return false;
  }
  if (row.count >= limit) return true;
  await sql("update rate_limits set count = count + 1 where key = $1", [key]);
  return false;
}

export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return headers.get("x-real-ip")?.trim() || "unknown";
}
