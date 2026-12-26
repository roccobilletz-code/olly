import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { getSite } from "@/lib/queries";
import { getWorkspaceId } from "@/lib/workspace";

export const runtime = "nodejs";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const workspaceId = await getWorkspaceId();
  const { id } = await context.params;
  const site = await getSite(workspaceId, id);
  if (!site) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await sql("delete from alerts where workspace_id = $1 and site_id = $2", [workspaceId, id]);
  await sql("delete from scans where workspace_id = $1 and site_id = $2", [workspaceId, id]);
  await sql("delete from sites where workspace_id = $1 and id = $2", [workspaceId, id]);
  return NextResponse.json({ ok: true });
}
