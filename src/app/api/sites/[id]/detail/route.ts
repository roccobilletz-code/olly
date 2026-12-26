import { NextResponse } from "next/server";
import { getSite, listScansForSite } from "@/lib/queries";
import { getWorkspaceId } from "@/lib/workspace";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const workspaceId = await getWorkspaceId();
  const { id } = await context.params;
  const site = await getSite(workspaceId, id);
  if (!site) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const history = await listScansForSite(workspaceId, id);
  return NextResponse.json({ site, history });
}
