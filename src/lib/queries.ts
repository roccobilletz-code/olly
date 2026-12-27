import { sql } from "./db";
import type { AlertRow, Region, ScanResult, ScanRow, SiteRow } from "./types";

function parseResult(value: unknown): ScanResult | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as ScanResult;
    } catch {
      return null;
    }
  }
  return value as ScanResult;
}

/**
 * Sites for a workspace. When a region is given, demo sites seeded for the
 * other region are hidden (samples without a sample_region are German/EU demos).
 * User-added sites are shown in both regions.
 */
export async function listSites(workspaceId: string, region?: Region): Promise<SiteRow[]> {
  if (!region) {
    return sql<SiteRow>(
      "select id, workspace_id, url, name, is_sample, created_at from sites where workspace_id = $1 order by is_sample desc, created_at asc",
      [workspaceId],
    );
  }
  return sql<SiteRow>(
    `select id, workspace_id, url, name, is_sample, created_at from sites
     where workspace_id = $1 and (not is_sample or coalesce(sample_region, 'de') = $2)
     order by is_sample desc, created_at asc`,
    [workspaceId, region],
  );
}

export async function getSite(workspaceId: string, siteId: string): Promise<SiteRow | null> {
  const rows = await sql<SiteRow>(
    "select id, workspace_id, url, name, is_sample, created_at from sites where workspace_id = $1 and id = $2",
    [workspaceId, siteId],
  );
  return rows[0] ?? null;
}

export async function listScansForSite(workspaceId: string, siteId: string): Promise<ScanRow[]> {
  const rows = await sql<ScanRow & { result: unknown }>(
    `select id, workspace_id, site_id, url, status, score, result, error, created_at, finished_at
     from scans where workspace_id = $1 and site_id = $2 order by created_at desc`,
    [workspaceId, siteId],
  );
  return rows.map((row) => ({ ...row, result: parseResult(row.result) }));
}

export async function latestScanForSite(workspaceId: string, siteId: string): Promise<ScanRow | null> {
  const rows = await listScansForSite(workspaceId, siteId);
  return rows[0] ?? null;
}

export async function getScan(workspaceId: string, scanId: string): Promise<ScanRow | null> {
  const rows = await sql<ScanRow & { result: unknown }>(
    `select id, workspace_id, site_id, url, status, score, result, error, created_at, finished_at
     from scans where workspace_id = $1 and id = $2`,
    [workspaceId, scanId],
  );
  const row = rows[0];
  if (!row) return null;
  return { ...row, result: parseResult(row.result) };
}

export async function getScanPublic(scanId: string): Promise<ScanRow | null> {
  const rows = await sql<ScanRow & { result: unknown }>(
    `select id, workspace_id, site_id, url, status, score, result, error, created_at, finished_at
     from scans where id = $1`,
    [scanId],
  );
  const row = rows[0];
  if (!row) return null;
  return { ...row, result: parseResult(row.result) };
}

export async function listAlerts(workspaceId: string, region?: Region): Promise<AlertRow[]> {
  if (!region) {
    return sql<AlertRow>(
      `select id, workspace_id, site_id, scan_id, kind, summary_de, summary_en, created_at
       from alerts where workspace_id = $1 order by created_at desc limit 20`,
      [workspaceId],
    );
  }
  return sql<AlertRow>(
    `select a.id, a.workspace_id, a.site_id, a.scan_id, a.kind, a.summary_de, a.summary_en, a.created_at
     from alerts a join sites s on s.id = a.site_id
     where a.workspace_id = $1 and (not s.is_sample or coalesce(s.sample_region, 'de') = $2)
     order by a.created_at desc limit 20`,
    [workspaceId, region],
  );
}

export async function previousFingerprint(workspaceId: string, siteId: string | null, url: string) {
  const rows = await sql<{ result: unknown }>(
    siteId
      ? `select result from scans where workspace_id = $1 and site_id = $2 and status = 'completed' order by created_at desc limit 1`
      : `select result from scans where workspace_id = $1 and url = $2 and status = 'completed' order by created_at desc limit 1`,
    siteId ? [workspaceId, siteId] : [workspaceId, url],
  );
  return parseResult(rows[0]?.result)?.fingerprint ?? null;
}
