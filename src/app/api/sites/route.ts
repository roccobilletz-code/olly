import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { newId } from "@/lib/ids";
import { listSites } from "@/lib/queries";
import { assertPublicUrl, ScanUrlError } from "@/lib/ssrf";
import { getWorkspaceId } from "@/lib/workspace";
import { resolveRegion } from "@/lib/region-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const workspaceId = await getWorkspaceId();
  const sites = await listSites(workspaceId, resolveRegion(request));
  return NextResponse.json({ sites });
}

export async function POST(request: Request) {
  const workspaceId = await getWorkspaceId();
  const existing = await listSites(workspaceId);
  if (existing.length >= 50) {
    return NextResponse.json({ error: "Site limit reached" }, { status: 400 });
  }
  let body: { url?: string; name?: string };
  try {
    body = (await request.json()) as { url?: string; name?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }
  try {
    const url = (await assertPublicUrl(body.url)).toString();
    const name = (body.name || new URL(url).hostname).toString().slice(0, 80);
    const id = newId();
    await sql("insert into sites (id, workspace_id, url, name, is_sample) values ($1, $2, $3, $4, false)", [
      id,
      workspaceId,
      url,
      name,
    ]);
    return NextResponse.json({ id, url, name });
  } catch (error) {
    const message = error instanceof ScanUrlError || error instanceof Error ? error.message : "Could not add site";
    const status = message.includes("unique") || message.includes("duplicate") ? 409 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
