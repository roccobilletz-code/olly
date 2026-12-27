import { sql } from "./db";
import { newId } from "./ids";
import { scoreFindings } from "./scanner/score";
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
  if (rows[0]?.seeded_at) {
    await ensureUsSamples(workspaceId);
    return;
  }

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
  await ensureUsSamples(workspaceId);
}

// ---------------------------------------------------------------------------
// US demo stores (shown only on /us/dashboard and /us/reports).
// Findings mirror the US scanner's check ids (ADA/WCAG, CCPA/CPRA, FTC).
// ---------------------------------------------------------------------------

type UsNote = "gaps" | "improved" | "stable" | "changed";
type UsSampleSite = {
  name: string;
  url: string;
  history: { daysAgo: number; note: UsNote }[];
};

const US_SAMPLES: UsSampleSite[] = [
  {
    name: "Demo: Brooklyn Candle Co.",
    url: "https://example.com/?demo=us-brooklyn-candle",
    history: [
      { daysAgo: 58, note: "gaps" },
      { daysAgo: 27, note: "gaps" },
      { daysAgo: 3, note: "improved" },
    ],
  },
  {
    name: "Demo: Pacific Trail Outfitters",
    url: "https://example.org/?demo=us-pacific-trail",
    history: [
      { daysAgo: 41, note: "gaps" },
      { daysAgo: 9, note: "changed" },
    ],
  },
  {
    name: "Demo: Austin Pet Supply",
    url: "https://example.net/?demo=us-austin-pet",
    history: [
      { daysAgo: 30, note: "stable" },
      { daysAgo: 2, note: "stable" },
    ],
  },
];

function uf(
  id: string,
  module: Finding["module"],
  status: Finding["status"],
  title: string,
  detail: string,
  fix: string,
  evidence?: string,
): Finding {
  return { id, module, status, title: { de: title, en: title }, detail: { de: detail, en: detail }, fix: { de: fix, en: fix }, evidence };
}

const DEMO = "Demo finding (sample data, not a live scan): ";

function usSampleFindings(site: UsSampleSite, note: UsNote): Finding[] {
  const url = site.url;
  const out: Finding[] = [];
  const brooklyn = site.url.includes("brooklyn");
  const pacific = site.url.includes("pacific");

  if (brooklyn) {
    const fixed = note === "improved";
    out.push(
      uf("us-ada-lang", "a11y", "pass", "Page language declared", DEMO + 'The <html> element declares lang="en" (WCAG 3.1.1 Language of Page).', "Keep the language attribute accurate on every page.", "en"),
      fixed
        ? uf("us-ada-alt", "a11y", "warn", "Some images are missing alt text", DEMO + "3 of 24 images have no alt attribute (WCAG 1.1.1 Non-text Content).", "Add descriptive alt text to product and banner images.", "3 / 24 missing")
        : uf("us-ada-alt", "a11y", "fail", "Images missing alt text", DEMO + "14 of 24 images have no alt attribute (WCAG 1.1.1 Non-text Content), a frequent issue in ADA Title III website demand letters.", "Add descriptive alt text to product and banner images.", "14 / 24 missing"),
      uf("us-ada-h1", "a11y", "pass", "Main heading (H1) present", DEMO + "The page has one H1 heading (WCAG 1.3.1 / 2.4.6).", "Keep a single descriptive H1 per page."),
      fixed
        ? uf("us-ada-labels", "a11y", "pass", "Form controls and buttons are labelled", DEMO + "Search and newsletter fields have accessible names (WCAG 1.3.1, 3.3.2, 4.1.2).", "Keep labels associated with new fields.")
        : uf("us-ada-labels", "a11y", "warn", "Unlabelled form controls or buttons", DEMO + "The newsletter email field and cart icon button have no accessible name (WCAG 3.3.2, 4.1.2).", "Add <label> elements or aria-label to inputs and icon buttons.", "2 unlabelled"),
      uf("us-ada-statement", "a11y", "warn", "No accessibility statement found", DEMO + "No link to an accessibility statement was found. A statement with a contact channel shows good faith on ADA accessibility.", "Publish an accessibility statement with a contact method for accessibility issues."),
      uf("us-ccpa-privacy", "legal", "pass", "Privacy Policy reachable", DEMO + "A privacy policy link was found and loads successfully.", "Review the policy at least yearly and after adding new trackers or vendors.", url + "policies/privacy-policy"),
      fixed
        ? uf("us-ccpa-optout", "legal", "pass", "“Do Not Sell or Share” / “Your Privacy Choices” found", DEMO + "A “Your Privacy Choices” link was added to the footer.", "Make sure the link actually lets consumers opt out of sale/sharing.")
        : uf("us-ccpa-optout", "legal", "fail", "No “Do Not Sell or Share” or “Your Privacy Choices” link", DEMO + "No CCPA/CPRA opt-out link was detected, while advertising pixels that can count as “sharing” are present.", "Add a “Your Privacy Choices” or “Do Not Sell or Share My Personal Information” link in the footer."),
      uf("us-ccpa-states", "legal", "warn", "No California / US state privacy disclosures found", DEMO + "The privacy policy does not describe California (CCPA/CPRA) or other US state privacy rights.", "Add a US state privacy rights section to the privacy policy."),
      uf("us-ftc-terms", "legal", "pass", "Terms of Service reachable", DEMO + "A terms of service link was found and loads successfully.", "Keep the terms of service easy to find before checkout."),
      uf("us-ftc-refund", "legal", "warn", "No Return / Refund Policy link found", DEMO + "No link to a return / refund policy was found on the homepage. The FTC expects refund and return terms to be clear and not misleading.", "Publish a clear return and refund policy and link it before purchase."),
      uf("us-ftc-shipping", "legal", "pass", "Shipping Policy reachable", DEMO + "A shipping policy link was found and loads successfully.", "Keep shipping times and costs clear."),
      uf("us-ftc-contact", "legal", "pass", "Contact page reachable", DEMO + "A contact page link was found and loads successfully.", "Keep a working contact method."),
      uf("us-ftc-pricing", "legal", "info", "Prices displayed", DEMO + "8 dollar prices found, with shipping/tax information nearby.", "Show the full price including mandatory fees."),
    );
  } else if (pacific) {
    const changed = note === "changed";
    out.push(
      changed
        ? uf("us-ada-lang", "a11y", "fail", "Missing <html lang> attribute", DEMO + "After the theme update the page no longer declares its language, a WCAG 2.1 A failure (3.1.1) commonly cited in ADA Title III website demand letters.", 'Add lang="en" to the <html> element.')
        : uf("us-ada-lang", "a11y", "pass", "Page language declared", DEMO + 'The <html> element declares lang="en" (WCAG 3.1.1).', "Keep the language attribute accurate."),
      uf("us-ada-alt", "a11y", "warn", "Some images are missing alt text", DEMO + "5 of 31 images have no alt attribute (WCAG 1.1.1 Non-text Content).", "Add descriptive alt text to product images.", "5 / 31 missing"),
      uf("us-ada-h1", "a11y", "warn", "No H1 heading found", DEMO + "No <h1> was found in the server-rendered HTML (WCAG 1.3.1 / 2.4.6).", "Add one descriptive <h1> that names the page."),
      uf("us-ada-labels", "a11y", "pass", "Form controls and buttons are labelled", DEMO + "Form fields and buttons have accessible names.", "Keep labels associated with new fields."),
      uf("us-ada-statement", "a11y", "pass", "Accessibility statement linked", DEMO + "An accessibility link was found in the footer.", "Keep the statement current."),
      uf("us-ccpa-privacy", "legal", "pass", "Privacy Policy reachable", DEMO + "A privacy policy link was found and loads successfully.", "Review the policy at least yearly."),
      uf("us-ccpa-optout", "legal", "warn", "Opt-out mentioned but no clear link found", DEMO + "Opt-out wording appears in the privacy policy, but no dedicated “Do Not Sell or Share My Personal Information” or “Your Privacy Choices” link was found.", "Add a clearly labelled opt-out link in the footer."),
      uf("us-ccpa-states", "legal", "pass", "US state privacy disclosures found", DEMO + "The privacy policy references California / CCPA rights.", "Keep state-specific rights sections up to date."),
      uf("us-ftc-terms", "legal", "pass", "Terms of Service reachable", DEMO + "A terms of service link was found and loads successfully.", "Keep the terms easy to find before checkout."),
      changed
        ? uf("us-ftc-refund", "legal", "fail", "Return / Refund Policy link is broken", DEMO + "The refund policy link responded with HTTP 404 after the redesign.", "Fix or redirect the broken refund policy link.", url + "pages/returns")
        : uf("us-ftc-refund", "legal", "pass", "Return / Refund Policy reachable", DEMO + "A return / refund policy link was found and loads successfully.", "Keep refund terms clear."),
      uf("us-ftc-shipping", "legal", "warn", "No Shipping Policy link found", DEMO + "No link to a shipping policy was found on the homepage. The FTC Mail Order Rule requires sellers to ship within the stated time (or 30 days).", "Publish a shipping policy with delivery times."),
      uf("us-ftc-contact", "legal", "pass", "Contact page reachable", DEMO + "A contact page link was found and loads successfully.", "Keep a working contact method."),
      uf("us-ftc-pricing", "legal", "info", "Prices displayed", DEMO + "12 dollar prices found.", "Show the full price including mandatory fees."),
    );
  } else {
    out.push(
      uf("us-ada-lang", "a11y", "pass", "Page language declared", DEMO + 'The <html> element declares lang="en" (WCAG 3.1.1).', "Keep the language attribute accurate."),
      uf("us-ada-alt", "a11y", "pass", "All images have alt text", DEMO + "18 images checked, all have an alt attribute (WCAG 1.1.1).", "Give new images alt text too."),
      uf("us-ada-h1", "a11y", "pass", "Main heading (H1) present", DEMO + "The page has one H1 heading.", "Keep a single descriptive H1 per page."),
      uf("us-ada-labels", "a11y", "pass", "Form controls and buttons are labelled", DEMO + "Form fields and buttons have accessible names.", "Keep labels associated with new fields."),
      uf("us-ada-statement", "a11y", "warn", "No accessibility statement found", DEMO + "No link to an accessibility statement was found.", "Publish an accessibility statement with a contact method."),
      uf("us-ccpa-privacy", "legal", "pass", "Privacy Policy reachable", DEMO + "A privacy policy link was found and loads successfully.", "Review the policy at least yearly."),
      uf("us-ccpa-optout", "legal", "pass", "“Do Not Sell or Share” / “Your Privacy Choices” found", DEMO + "A “Your Privacy Choices” link was found in the footer.", "Make sure the link actually lets consumers opt out."),
      uf("us-ccpa-states", "legal", "pass", "US state privacy disclosures found", DEMO + "The privacy policy references California / CCPA rights.", "Keep state-specific rights sections up to date."),
      uf("us-ftc-terms", "legal", "pass", "Terms of Service reachable", DEMO + "A terms of service link was found and loads successfully.", "Keep the terms easy to find before checkout."),
      uf("us-ftc-refund", "legal", "pass", "Return / Refund Policy reachable", DEMO + "A return / refund policy link was found and loads successfully.", "Keep refund terms clear."),
      uf("us-ftc-shipping", "legal", "pass", "Shipping Policy reachable", DEMO + "A shipping policy link was found and loads successfully.", "Keep shipping times clear."),
      uf("us-ftc-contact", "legal", "pass", "Contact page reachable", DEMO + "A contact page link was found and loads successfully.", "Keep a working contact method."),
      uf("us-ftc-pricing", "legal", "info", "Prices displayed", DEMO + "9 dollar prices found, with shipping/tax information nearby.", "Show the full price including mandatory fees."),
    );
  }

  const changed = note === "changed";
  out.push(
    uf("us-sec-https", "layout", "pass", "HTTPS / SSL enabled", DEMO + "The page was loaded over HTTPS.", "Keep the certificate valid and redirect HTTP to HTTPS.", url),
    brooklyn
      ? uf("us-cookie-notice", "layout", "warn", "No cookie notice detected", DEMO + "No cookie banner, consent manager or cookie notice link was detected.", "Add a cookie notice and opt-out choices where state laws require them.")
      : uf("us-cookie-notice", "layout", "pass", "Cookie notice / consent indicator found", DEMO + "A cookie consent banner was detected.", "Keep the notice accurate."),
    pacific
      ? uf("us-dmca", "layout", "warn", "Copyright notice found, no DMCA notice", DEMO + "A copyright notice was found, but no DMCA notice or designated-agent information.", "Add a DMCA policy if users can upload content.")
      : uf("us-dmca", "layout", "pass", "Copyright notice found", DEMO + "A copyright notice was found in the footer.", "Keep the copyright notice current."),
    changed
      ? uf("us-broken-compliance", "links", "fail", "Broken compliance links", DEMO + "1 of 5 compliance links did not return a successful response.", "Fix or redirect the broken policy links.", "404 " + url + "pages/returns")
      : uf("us-broken-compliance", "links", "pass", "Compliance links load correctly", DEMO + "Compliance pages checked; all returned a successful response.", "Recheck after site redesigns."),
    uf("broken-links", "links", changed ? "warn" : "pass", changed ? "Dead links or assets found" : "No dead links found", DEMO + (changed ? "1 internal link returned HTTP 404." : "Checked internal links returned successfully."), "Repair broken targets."),
    uf(
      "layout-baseline",
      "layout",
      changed ? "warn" : "pass",
      changed ? "Change versus the previous scan" : "Layout snapshot saved",
      DEMO + "Demo snapshot for the first US dashboard visit.",
      "Scan a real URL to see live values.",
    ),
  );
  return out;
}

function usFingerprint(title: string, changed: boolean): LayoutFingerprint {
  return { ...fingerprint(title, changed), lang: "en", headingOutline: [`h1:${title}`, "h2:Shop all"] };
}

function usSampleResult(site: UsSampleSite, note: UsNote, daysAgo: number): ScanResult {
  const changed = note === "changed";
  const findings = usSampleFindings(site, note);
  const { score, moduleScores } = scoreFindings(findings);
  return {
    url: site.url,
    finalUrl: site.url,
    fetchedAt: new Date(Date.now() - daysAgo * 86400000).toISOString(),
    score,
    moduleScores,
    findings,
    pagesScanned: [site.url],
    linksChecked: 14,
    brokenLinks: changed ? [{ url: `${site.url}&page=returns`, status: 404, from: site.url, kind: "page" }] : [],
    fingerprint: usFingerprint(site.name, changed),
    layoutDiff: changed
      ? { changed: true, changes: [{ de: "Demo: Theme-Update bei Pacific Trail Outfitters erkannt.", en: "Demo: theme update detected on Pacific Trail Outfitters." }] }
      : { changed: false, changes: [] },
    engine: { html: true, screenshot: false },
    httpStatus: 200,
    region: "us",
  };
}

async function ensureUsSamples(workspaceId: string): Promise<void> {
  const rows = await sql<{ us_seeded_at: string | null }>("select us_seeded_at from workspaces where id = $1", [workspaceId]);
  if (rows[0]?.us_seeded_at) return;

  for (const sample of US_SAMPLES) {
    const siteId = newId();
    await sql(
      "insert into sites (id, workspace_id, url, name, is_sample, sample_region) values ($1, $2, $3, $4, true, 'us') on conflict (workspace_id, url) do nothing",
      [siteId, workspaceId, sample.url, sample.name],
    );
    const stored = await sql<{ id: string }>(
      "select id from sites where workspace_id = $1 and url = $2 and sample_region = 'us'",
      [workspaceId, sample.url],
    );
    const id = stored[0]?.id;
    if (!id) continue;
    for (const point of sample.history) {
      const scanId = newId();
      const result = usSampleResult(sample, point.note, point.daysAgo);
      const created = new Date(Date.now() - point.daysAgo * 86400000).toISOString();
      await sql(
        `insert into scans (id, workspace_id, site_id, url, status, score, result, created_at, finished_at)
         values ($1, $2, $3, $4, 'completed', $5, $6::jsonb, $7, $7)`,
        [scanId, workspaceId, id, sample.url, result.score, JSON.stringify(result), created],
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
            "Demo: Theme-Update und defekter Rückerstattungs-Link bei Pacific Trail Outfitters erkannt.",
            "Demo: theme update and broken refund policy link detected on Pacific Trail Outfitters.",
            created,
          ],
        );
      }
    }
  }

  await sql("update workspaces set us_seeded_at = now() where id = $1", [workspaceId]);
}
