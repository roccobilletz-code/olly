import { createHash } from "node:crypto";
import type { CheerioAPI } from "cheerio";
import type { LayoutDiff, LayoutFingerprint, Localized } from "../types";
import { collectLinks, visibleText } from "./html";

function sha(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

export async function buildFingerprint($: CheerioAPI, html: string, pageUrl: string): Promise<LayoutFingerprint> {
  const title = $("title").first().text().trim();
  const lang = ($("html").attr("lang") || "").trim();
  const h1 = $("h1")
    .toArray()
    .map((el) => $(el).text().replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 5);
  const headingOutline = $("h1, h2, h3")
    .toArray()
    .map((el) => `${(el.tagName || "").toLowerCase()}:${$(el).text().replace(/\s+/g, " ").trim().slice(0, 80)}`)
    .slice(0, 20);
  const assets = collectLinks($, pageUrl)
    .filter((item) => item.kind === "asset")
    .map((item) => item.href)
    .slice(0, 30);
  const text = visibleText($);
  const structure = [
    $("header").length,
    $("nav").length,
    $("main").length,
    $("footer").length,
    $("a").length,
    $("img").length,
    $("form").length,
    $("button").length,
    headingOutline.join("|"),
  ].join(";");
  // Structured DOM/layout fingerprint works in every container. A headless
  // browser is not used here because it would follow redirects outside the SSRF checks.
  const screenshotHash: string | null = null;
  return {
    title,
    lang,
    h1,
    headingOutline,
    linkCount: $("a").length,
    imageCount: $("img").length,
    formCount: $("form").length,
    textHash: sha(text.slice(0, 20000)),
    structureHash: sha(structure),
    assetUrls: assets,
    htmlBytes: Buffer.byteLength(html),
    screenshotHash,
    capturedWith: screenshotHash ? "dom+chrome" : "dom",
  };
}

function change(de: string, en: string): Localized {
  return { de, en };
}

export function diffFingerprints(previous: LayoutFingerprint | null, current: LayoutFingerprint): LayoutDiff | null {
  if (!previous) return null;
  const changes: Localized[] = [];
  if (previous.title !== current.title) {
    changes.push(change(`Titel geändert: „${previous.title}“ → „${current.title}“`, `Title changed: “${previous.title}” → “${current.title}”`));
  }
  if (previous.structureHash !== current.structureHash) {
    changes.push(change("Die Seitenstruktur (Landmarken, Links, Überschriften) hat sich geändert.", "The page structure (landmarks, links, headings) changed."));
  }
  if (previous.textHash !== current.textHash) {
    changes.push(change("Der sichtbare Seitentext hat sich geändert.", "The visible page text changed."));
  }
  if (previous.linkCount !== current.linkCount) {
    changes.push(change(`Anzahl Links: ${previous.linkCount} → ${current.linkCount}`, `Link count: ${previous.linkCount} → ${current.linkCount}`));
  }
  if (previous.imageCount !== current.imageCount) {
    changes.push(change(`Anzahl Bilder: ${previous.imageCount} → ${current.imageCount}`, `Image count: ${previous.imageCount} → ${current.imageCount}`));
  }
  const prevAssets = new Set(previous.assetUrls);
  const nextAssets = new Set(current.assetUrls);
  const added = current.assetUrls.filter((url) => !prevAssets.has(url));
  const removed = previous.assetUrls.filter((url) => !nextAssets.has(url));
  if (added.length || removed.length) {
    changes.push(
      change(
        `Assets geändert: ${added.length} neu, ${removed.length} entfernt.`,
        `Assets changed: ${added.length} added, ${removed.length} removed.`,
      ),
    );
  }
  if (previous.screenshotHash && current.screenshotHash && previous.screenshotHash !== current.screenshotHash) {
    changes.push(change("Der visuelle Screenshot-Hash weicht vom letzten Scan ab.", "The visual screenshot hash differs from the previous scan."));
  }
  if (Math.abs(previous.htmlBytes - current.htmlBytes) > Math.max(1500, previous.htmlBytes * 0.15)) {
    changes.push(
      change(
        `HTML-Größe deutlich verändert: ${previous.htmlBytes} → ${current.htmlBytes} Bytes.`,
        `HTML size changed noticeably: ${previous.htmlBytes} → ${current.htmlBytes} bytes.`,
      ),
    );
  }
  return { changed: changes.length > 0, changes };
}

export function layoutFindings(fingerprint: LayoutFingerprint, diff: LayoutDiff | null): import("../types").Finding[] {
  const findings: import("../types").Finding[] = [
    {
      id: "layout-baseline",
      module: "layout",
      status: "pass",
      title: { de: "Layout-Snapshot gespeichert", en: "Layout snapshot saved" },
      detail: {
        de: `Fingerprint über Struktur, Text, Assets${fingerprint.screenshotHash ? " und Screenshot" : ""} erfasst (${fingerprint.capturedWith}).`,
        en: `Fingerprint captured for structure, text, assets${fingerprint.screenshotHash ? ", and screenshot" : ""} (${fingerprint.capturedWith}).`,
      },
      fix: {
        de: "Beim nächsten Scan vergleicht Olly diesen Stand und meldet Abweichungen.",
        en: "On the next scan, Olly compares this baseline and reports differences.",
      },
      evidence: `${fingerprint.structureHash} / ${fingerprint.textHash}`,
    },
  ];
  if (diff?.changed) {
    findings.push({
      id: "layout-diff",
      module: "layout",
      status: "warn",
      title: { de: "Änderung gegenüber dem letzten Scan", en: "Change versus the previous scan" },
      detail: {
        de: diff.changes.map((c) => c.de).join(" "),
        en: diff.changes.map((c) => c.en).join(" "),
      },
      fix: {
        de: "Die Änderung mit dem letzten Deployment abgleichen. Unerwartete Layout- oder Asset-Wechsel vor dem Kundenhinweis prüfen.",
        en: "Compare the change with the latest deployment. Review unexpected layout or asset shifts before a client notices.",
      },
    });
  } else if (diff && !diff.changed) {
    findings.push({
      id: "layout-stable",
      module: "layout",
      status: "pass",
      title: { de: "Keine Layout-Änderung erkannt", en: "No layout change detected" },
      detail: {
        de: "Struktur, Text und Assets entsprechen dem vorherigen Snapshot.",
        en: "Structure, text, and assets match the previous snapshot.",
      },
      fix: {
        de: "Weiter regelmäßig scannen, damit spätere Abweichungen auffallen.",
        en: "Keep scanning regularly so later differences stand out.",
      },
    });
  }
  return findings;
}
