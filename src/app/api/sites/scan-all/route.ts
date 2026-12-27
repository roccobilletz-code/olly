import { NextResponse } from "next/server";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";
import { listSites } from "@/lib/queries";
import { executeAndStoreScan } from "@/lib/scan-service";
import { getWorkspaceId } from "@/lib/workspace";
import { resolveRegion } from "@/lib/region-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const workspaceId = await getWorkspaceId();
  const limited = await hitRateLimit(`batch:${workspaceId}:${clientIp(request.headers)}`, 4, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json({ error: "Too many batch scans. Please try again later." }, { status: 429 });
  }
  let explicit: unknown;
  try {
    explicit = ((await request.clone().json()) as { region?: unknown })?.region;
  } catch {
    explicit = undefined;
  }
  const region = resolveRegion(request, explicit);
  const sites = (await listSites(workspaceId, region)).slice(0, 5);
  const results: { siteId: string; scanId?: string; error?: string }[] = [];
  for (const site of sites) {
    try {
      const { scanId } = await executeAndStoreScan({ workspaceId, url: site.url, siteId: site.id, region });
      results.push({ siteId: site.id, scanId });
    } catch (error) {
      results.push({ siteId: site.id, error: error instanceof Error ? error.message : "Scan failed" });
    }
  }
  return NextResponse.json({ results });
}
