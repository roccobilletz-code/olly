import { NextResponse } from "next/server";
import { latestScanForSite, listAlerts, listScansForSite, listSites } from "@/lib/queries";
import { getWorkspaceId } from "@/lib/workspace";
import { resolveRegion } from "@/lib/region-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const workspaceId = await getWorkspaceId();
  const region = resolveRegion(request);
  const sites = await listSites(workspaceId, region);
  const alerts = await listAlerts(workspaceId, region);
  const detailed = [];
  for (const site of sites) {
    const history = await listScansForSite(workspaceId, site.id);
    detailed.push({
      ...site,
      latest: await latestScanForSite(workspaceId, site.id),
      history: history.slice(0, 8),
    });
  }
  return NextResponse.json({ sites: detailed, alerts, region });
}
