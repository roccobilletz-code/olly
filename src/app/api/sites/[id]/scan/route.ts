import { NextResponse } from "next/server";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";
import { getSite } from "@/lib/queries";
import { executeAndStoreScan } from "@/lib/scan-service";
import { ScanUrlError } from "@/lib/ssrf";
import { getWorkspaceId } from "@/lib/workspace";
import { resolveRegion } from "@/lib/region-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const workspaceId = await getWorkspaceId();
  const limited = await hitRateLimit(`rescan:${workspaceId}:${clientIp(request.headers)}`, 20, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json({ error: "Too many scans. Please try again later." }, { status: 429 });
  }
  const { id } = await context.params;
  const site = await getSite(workspaceId, id);
  if (!site) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const { scanId, result } = await executeAndStoreScan({ workspaceId, url: site.url, siteId: site.id, region: resolveRegion(request, await readRegion(request)) });
    return NextResponse.json({ scanId, score: result.score });
  } catch (error) {
    const message = error instanceof ScanUrlError || error instanceof Error ? error.message : "Scan failed";
    return NextResponse.json({ error: message }, { status: error instanceof ScanUrlError ? 400 : 502 });
  }
}

async function readRegion(request: Request): Promise<unknown> {
  try {
    const body = (await request.clone().json()) as { region?: unknown };
    return body?.region;
  } catch {
    return undefined;
  }
}
