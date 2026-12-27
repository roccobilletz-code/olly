import { sql } from "./db";
import { newId } from "./ids";
import { previousFingerprint } from "./queries";
import { runScan } from "./scanner/run";
import { ScanUrlError, normalizeScanUrl } from "./ssrf";
import type { Region, ScanResult } from "./types";

export async function executeAndStoreScan(options: {
  workspaceId: string;
  url: string;
  siteId?: string | null;
  region?: Region;
}): Promise<{ scanId: string; result: ScanResult }> {
  const normalized = normalizeScanUrl(options.url).toString();
  const scanId = newId();
  await sql(
    `insert into scans (id, workspace_id, site_id, url, status) values ($1, $2, $3, $4, 'running')`,
    [scanId, options.workspaceId, options.siteId ?? null, normalized],
  );

  try {
    const previous = await previousFingerprint(options.workspaceId, options.siteId ?? null, normalized);
    const result = await runScan(normalized, previous, options.region ?? "de");
    await sql(
      `update scans set status = 'completed', score = $2, result = $3::jsonb, finished_at = now(), url = $4 where id = $1`,
      [scanId, result.score, JSON.stringify(result), result.finalUrl],
    );
    if (options.siteId && result.layoutDiff?.changed) {
      await sql(
        `insert into alerts (id, workspace_id, site_id, scan_id, kind, summary_de, summary_en)
         values ($1, $2, $3, $4, 'layout', $5, $6)`,
        [
          newId(),
          options.workspaceId,
          options.siteId,
          scanId,
          `Layout-Änderung auf ${result.finalUrl} erkannt.`,
          `Layout change detected on ${result.finalUrl}.`,
        ],
      );
    }
    if (options.siteId && result.score < 70) {
      await sql(
        `insert into alerts (id, workspace_id, site_id, scan_id, kind, summary_de, summary_en)
         values ($1, $2, $3, $4, 'score', $5, $6)`,
        [
          newId(),
          options.workspaceId,
          options.siteId,
          scanId,
          `Health-Score ${result.score} liegt unter 70.`,
          `Health score ${result.score} is below 70.`,
        ],
      );
    }
    return { scanId, result };
  } catch (error) {
    const message = error instanceof ScanUrlError || error instanceof Error ? error.message : "Scan failed";
    await sql(`update scans set status = 'failed', error = $2, finished_at = now() where id = $1`, [scanId, message]);
    throw error;
  }
}
