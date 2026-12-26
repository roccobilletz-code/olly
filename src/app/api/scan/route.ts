import { NextResponse } from "next/server";
import { clientIp, hitRateLimit } from "@/lib/rate-limit";
import { executeAndStoreScan } from "@/lib/scan-service";
import { ScanUrlError } from "@/lib/ssrf";
import { getWorkspaceId } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const workspaceId = await getWorkspaceId();
  const limited = await hitRateLimit(`scan:${clientIp(request.headers)}`, 40, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json({ error: "Too many scans. Please try again later." }, { status: 429 });
  }
  let body: { url?: string };
  try {
    body = (await request.json()) as { url?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }
  try {
    const { scanId, result } = await executeAndStoreScan({ workspaceId, url: body.url });
    return NextResponse.json({ scanId, score: result.score });
  } catch (error) {
    const message = error instanceof ScanUrlError || error instanceof Error ? error.message : "Scan failed";
    const status = error instanceof ScanUrlError ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
