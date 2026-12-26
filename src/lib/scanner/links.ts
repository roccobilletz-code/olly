import type { CheerioAPI } from "cheerio";
import { probeUrl } from "../safe-fetch";
import type { BrokenLink, Finding } from "../types";
import { collectLinks, sameSite } from "./html";

const MAX_LINKS = 28;

export async function runLinkChecks(
  $: CheerioAPI,
  pageUrl: string,
): Promise<{ findings: Finding[]; broken: BrokenLink[]; checked: number }> {
  const collected = collectLinks($, pageUrl);
  const unique = new Map<string, { href: string; kind: "page" | "asset"; internal: boolean }>();
  for (const item of collected) {
    if (unique.has(item.href)) continue;
    unique.set(item.href, { href: item.href, kind: item.kind, internal: sameSite(item.href, pageUrl) });
  }
  const ranked = [...unique.values()].sort((a, b) => Number(b.internal) - Number(a.internal) || Number(a.kind === "asset") - Number(b.kind === "asset"));
  const sample = ranked.slice(0, MAX_LINKS);

  const broken: BrokenLink[] = [];
  const warnings: BrokenLink[] = [];
  const concurrency = 5;
  for (let i = 0; i < sample.length; i += concurrency) {
    const batch = sample.slice(i, i + concurrency);
    const results = await Promise.all(
      batch.map(async (item) => {
        const probe = await probeUrl(item.href);
        return { item, probe };
      }),
    );
    for (const { item, probe } of results) {
      if (probe.status === null || probe.status >= 500) {
        broken.push({ url: item.href, status: probe.status, from: pageUrl, kind: item.kind });
      } else if (probe.status >= 400) {
        if (probe.status === 401 || probe.status === 403 || probe.status === 429) {
          warnings.push({ url: item.href, status: probe.status, from: pageUrl, kind: item.kind });
        } else {
          broken.push({ url: item.href, status: probe.status, from: pageUrl, kind: item.kind });
        }
      }
    }
  }

  const findings: Finding[] = [];
  if (broken.length === 0) {
    findings.push({
      id: "broken-links",
      module: "links",
      status: warnings.length ? "warn" : "pass",
      title: {
        de: warnings.length ? "Keine toten Links, einige gesperrt" : "Keine toten Links gefunden",
        en: warnings.length ? "No dead links, some blocked" : "No dead links found",
      },
      detail: {
        de: `${sample.length} interne und externe Ziele geprüft.${warnings.length ? ` ${warnings.length} antworteten mit 401/403/429.` : ""}`,
        en: `${sample.length} internal and external targets checked.${warnings.length ? ` ${warnings.length} responded with 401/403/429.` : ""}`,
      },
      fix: {
        de: "Gesperrte Ziele im Browser gegenprüfen. 404 und 5xx zeitnah reparieren.",
        en: "Recheck blocked targets in a browser. Repair 404 and 5xx promptly.",
      },
      evidence: warnings
        .slice(0, 4)
        .map((w) => `${w.status} ${w.url}`)
        .join(" | "),
    });
  } else {
    findings.push({
      id: "broken-links",
      module: "links",
      status: "fail",
      title: { de: "Tote Links oder Assets gefunden", en: "Dead links or assets found" },
      detail: {
        de: `${broken.length} von ${sample.length} geprüften Zielen sind fehlgeschlagen.`,
        en: `${broken.length} of ${sample.length} checked targets failed.`,
      },
      fix: {
        de: "Die gemeldeten URLs öffnen, weiterleiten oder entfernen. Besonders Footer-, Checkout- und Asset-Links prüfen.",
        en: "Open, redirect, or remove the reported URLs. Pay special attention to footer, checkout, and asset links.",
      },
      evidence: broken
        .slice(0, 6)
        .map((b) => `${b.status ?? "ERR"} ${b.url}`)
        .join(" | "),
    });
  }

  return { findings, broken, checked: sample.length };
}
