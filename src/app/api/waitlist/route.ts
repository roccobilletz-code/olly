import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const limited = await hitRateLimit(`waitlist:${clientIp(request.headers)}`, 8, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }
  let body: { email?: string; name?: string; company?: string; plan?: string; message?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const email = (body.email || "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 160) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }
  const plan = ["solo", "shop", "agency", "pro"].includes(body.plan || "") ? body.plan : "agency";
  await sql(
    `insert into waitlist (id, email, name, company, plan, message) values ($1, $2, $3, $4, $5, $6)`,
    [
      newId(),
      email,
      (body.name || "").slice(0, 80),
      (body.company || "").slice(0, 120),
      plan,
      (body.message || "").slice(0, 1000),
    ],
  );
  return NextResponse.json({ ok: true });
}
