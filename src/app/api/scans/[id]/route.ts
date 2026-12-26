import { NextResponse } from "next/server";
import { getScanPublic } from "@/lib/queries";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const scan = await getScanPublic(id);
  if (!scan || scan.status !== "completed" || !scan.result) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: scan.id,
    url: scan.url,
    score: scan.score,
    created_at: scan.created_at,
    result: scan.result,
  });
}
