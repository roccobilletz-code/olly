import { safeFetch } from "../safe-fetch";
import type { LayoutFingerprint, ScanResult } from "../types";
import { runA11yChecks } from "./a11y";
import { findLegalLinks, loadHtml } from "./html";
import { buildFingerprint, diffFingerprints, layoutFindings } from "./layout";
import { runLegalChecks } from "./legal";
import { runLinkChecks } from "./links";
import { scoreFindings } from "./score";

export async function runScan(url: string, previous: LayoutFingerprint | null): Promise<ScanResult> {
  const page = await safeFetch(url, { timeoutMs: 9000 });
  if (page.status >= 400) {
    throw new Error(`The website responded with status ${page.status}`);
  }
  const looksHtml = /html|xml|text\/plain/i.test(page.contentType) || page.body.includes("<html") || page.body.includes("<!DOCTYPE");
  if (!looksHtml) {
    throw new Error("The URL did not return an HTML page");
  }

  const $ = loadHtml(page.body);
  const legalLinks = findLegalLinks($, page.finalUrl);
  const extraPages: { url: string; status: number; kind: string }[] = [];
  const pagesScanned = [page.finalUrl];

  for (const [kind, href] of [
    ["Impressum", legalLinks.impressum],
    ["Datenschutz", legalLinks.datenschutz],
  ] as const) {
    if (!href) continue;
    try {
      const extra = await safeFetch(href, { timeoutMs: 7000, maxBytes: 800_000 });
      extraPages.push({ url: extra.finalUrl, status: extra.status, kind });
      pagesScanned.push(extra.finalUrl);
    } catch {
      extraPages.push({ url: href, status: 0, kind });
    }
  }

  const legal = runLegalChecks(page, $, extraPages);
  const a11y = runA11yChecks($);
  const links = await runLinkChecks($, page.finalUrl);
  const fingerprint = await buildFingerprint($, page.body, page.finalUrl);
  const layoutDiff = diffFingerprints(previous, fingerprint);
  const layout = layoutFindings(fingerprint, layoutDiff);
  const findings = [...legal, ...a11y, ...links.findings, ...layout];
  const { score, moduleScores } = scoreFindings(findings);

  return {
    url,
    finalUrl: page.finalUrl,
    fetchedAt: new Date().toISOString(),
    score,
    moduleScores,
    findings,
    pagesScanned,
    linksChecked: links.checked,
    brokenLinks: links.broken,
    fingerprint,
    layoutDiff,
    engine: { html: true, screenshot: Boolean(fingerprint.screenshotHash) },
    httpStatus: page.status,
  };
}
