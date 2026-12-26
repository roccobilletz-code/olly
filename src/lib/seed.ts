import { sql } from "./db";
import { newId } from "./ids";
import type { Finding, LayoutFingerprint, ScanResult } from "./types";

type SampleSite = {
  name: string;
  url: string;
  history: { daysAgo: number; score: number; note: "stable" | "widerruf" | "changed" }[];
};

const SAMPLES: SampleSite[] = [
  {
    name: "Demo: Nordlicht Shop",
    url: "https://example.com",
    history: [
      { daysAgo: 62, score: 71, note: "widerruf" },
      { daysAgo: 31, score: 78, note: "widerruf" },
      { daysAgo: 4, score: 84, note: "stable" },
    ],
  },
  {
    name: "Demo: Atelier Weber",
    url: "https://www.iana.org",
    history: [
      { daysAgo: 45, score: 66, note: "widerruf" },
      { daysAgo: 12, score: 69, note: "changed" },
    ],
  },
  {
    name: "Demo: Agenturkunde Hafen",
    url: "https://example.org",
    history: [
      { daysAgo: 28, score: 88, note: "stable" },
      { daysAgo: 2, score: 91, note: "stable" },
    ],
  },
];

function fingerprint(title: string, changed: boolean): LayoutFingerprint {
  return {
    title,
    lang: "de",
    h1: [title],
    headingOutline: [`h1:${title}`, "h2:Sortiment"],
    linkCount: changed ? 28 : 24,
    imageCount: changed ? 11 : 9,
    formCount: 1,
    textHash: changed ? "sampletextchg001" : "sampletextbase01",
    structureHash: changed ? "samplestructchg1" : "samplestructbase",
    assetUrls: changed
      ? ["https://cdn.example/app.css", "https://cdn.example/hero-v2.webp"]
      : ["https://cdn.example/app.css", "https://cdn.example/hero.webp"],
    htmlBytes: changed ? 48210 : 45120,
    screenshotHash: null,
    capturedWith: "dom",
  };
}

function sampleFindings(note: SampleSite["history"][number]["note"], url: string): Finding[] {
  const widerrufFail = note === "widerruf";
  return [
    {
      id: "https",
      module: "legal",
      status: "pass",
      title: { de: "HTTPS ist aktiv", en: "HTTPS is enabled" },
      detail: { de: "Beispielbefund aus dem Demo-Datensatz.", en: "Sample finding from the demo dataset." },
      fix: { de: "HTTPS beibehalten.", en: "Keep HTTPS in place." },
      evidence: url,
    },
    {
      id: "impressum",
      module: "legal",
      status: "pass",
      title: { de: "Impressum verlinkt", en: "Impressum linked" },
      detail: { de: "Demo-Befund: Impressum-Link vorhanden.", en: "Demo finding: Impressum link present." },
      fix: { de: "Link im Footer halten.", en: "Keep the footer link." },
    },
    {
      id: "widerruf",
      module: "legal",
      status: widerrufFail ? "fail" : "pass",
      title: {
        de: widerrufFail ? "Kein Widerrufsbutton gefunden" : "Widerrufsfunktion erkennbar",
        en: widerrufFail ? "No withdrawal button found" : "Withdrawal control detected",
      },
      detail: {
        de: widerrufFail
          ? "Demo-Befund: „Vertrag widerrufen“ fehlt im Beispielshop."
          : "Demo-Befund: Widerrufshinweis vorhanden.",
        en: widerrufFail
          ? "Demo finding: “Vertrag widerrufen” is missing on the sample shop."
          : "Demo finding: withdrawal hint present.",
      },
      fix: {
        de: "Sichtbaren Widerrufsbutton ergänzen. Keine Rechtsberatung.",
        en: "Add a visible withdrawal button. Not legal advice.",
      },
    },
    {
      id: "alt",
      module: "a11y",
      status: note === "changed" ? "warn" : "pass",
      title: { de: "Bilder und Alt-Texte", en: "Images and alt text" },
      detail: { de: "Demo-Befund zur Barrierefreiheit.", en: "Demo accessibility finding." },
      fix: { de: "Alt-Texte pflegen.", en: "Maintain alt text." },
    },
    {
      id: "broken-links",
      module: "links",
      status: note === "changed" ? "fail" : "pass",
      title: {
        de: note === "changed" ? "Tote Links oder Assets gefunden" : "Keine toten Links gefunden",
        en: note === "changed" ? "Dead links or assets found" : "No dead links found",
      },
      detail: { de: "Demo-Befund aus dem Beispielverlauf.", en: "Demo finding from the sample history." },
      fix: { de: "Defekte Ziele reparieren.", en: "Repair broken targets." },
    },
    {
      id: "layout-baseline",
      module: "layout",
      status: note === "changed" ? "warn" : "pass",
      title: {
        de: note === "changed" ? "Änderung gegenüber dem letzten Scan" : "Layout-Snapshot gespeichert",
        en: note === "changed" ? "Change versus the previous scan" : "Layout snapshot saved",
      },
      detail: { de: "Demo-Snapshot für den ersten Dashboard-Besuch.", en: "Demo snapshot for the first dashboard visit." },
      fix: { de: "Echte URL scannen, um Live-Werte zu sehen.", en: "Scan a real URL to see live values." },
    },
  ];
}

function sampleResult(site: SampleSite, score: number, note: SampleSite["history"][number]["note"], daysAgo: number): ScanResult {
  const changed = note === "changed";
  return {
    url: site.url,
    finalUrl: site.url,
    fetchedAt: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    score,
    moduleScores: {
      legal: Math.max(40, score - 4),
      a11y: Math.max(40, score + 2),
      links: note === "changed" ? 62 : Math.min(100, score + 4),
      layout: changed ? 78 : 96,
    },
    findings: sampleFindings(note, site.url),
    pagesScanned: [site.url],
    linksChecked: 12,
    brokenLinks:
      note === "changed"
        ? [{ url: `${site.url}/alter-katalog`, status: 404, from: site.url, kind: "page" }]
        : [],
    fingerprint: fingerprint(site.name, changed),
    layoutDiff: changed
      ? {
          changed: true,
          changes: [
            {
              de: "Demo: Hero-Asset und Linkanzahl haben sich geändert.",
              en: "Demo: hero asset and link count changed.",
            },
          ],
        }
      : { changed: false, changes: [] },
    engine: { html: true, screenshot: false },
    httpStatus: 200,
  };
}

export async function ensureWorkspace(workspaceId: string): Promise<void> {
  await sql("insert into workspaces (id) values ($1) on conflict (id) do nothing", [workspaceId]);
  const rows = await sql<{ seeded_at: string | null }>("select seeded_at from workspaces where id = $1", [workspaceId]);
  if (rows[0]?.seeded_at) return;

  for (const sample of SAMPLES) {
    const siteId = newId();
    await sql(
      "insert into sites (id, workspace_id, url, name, is_sample) values ($1, $2, $3, $4, true) on conflict (workspace_id, url) do nothing",
      [siteId, workspaceId, sample.url, sample.name],
    );
    const stored = await sql<{ id: string }>("select id from sites where workspace_id = $1 and url = $2", [
      workspaceId,
      sample.url,
    ]);
    const id = stored[0]?.id;
    if (!id) continue;
    for (const point of sample.history) {
      const scanId = newId();
      const result = sampleResult(sample, point.score, point.note, point.daysAgo);
      const created = new Date(Date.now() - point.daysAgo * 86400000).toISOString();
      await sql(
        `insert into scans (id, workspace_id, site_id, url, status, score, result, created_at, finished_at)
         values ($1, $2, $3, $4, 'completed', $5, $6::jsonb, $7, $7)`,
        [scanId, workspaceId, id, sample.url, point.score, JSON.stringify(result), created],
      );
      if (point.note === "changed") {
        await sql(
          `insert into alerts (id, workspace_id, site_id, scan_id, kind, summary_de, summary_en, created_at)
           values ($1, $2, $3, $4, 'layout', $5, $6, $7)`,
          [
            newId(),
            workspaceId,
            id,
            scanId,
            "Demo: Layout- und Asset-Änderung bei Atelier Weber erkannt.",
            "Demo: layout and asset change detected on Atelier Weber.",
            created,
          ],
        );
      }
    }
  }

  await sql("update workspaces set seeded_at = now() where id = $1", [workspaceId]);
}
