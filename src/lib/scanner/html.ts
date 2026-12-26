import * as cheerio from "cheerio";
import type { CheerioAPI } from "cheerio";

export function loadHtml(html: string): CheerioAPI {
  return cheerio.load(html);
}

export function visibleText($: CheerioAPI): string {
  const clone = $.root().clone();
  clone.find("script, style, noscript").remove();
  return clone.text().replace(/\s+/g, " ").trim();
}

export function absoluteUrl(href: string, base: string): string | null {
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith("#") || /^(mailto|tel|javascript|data|blob):/i.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(trimmed, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

export function sameSite(a: string, b: string): boolean {
  try {
    const left = new URL(a);
    const right = new URL(b);
    const host = (value: string) => value.replace(/^www\./, "").toLowerCase();
    return host(left.hostname) === host(right.hostname);
  } catch {
    return false;
  }
}

export function collectLinks($: CheerioAPI, base: string): { href: string; text: string; kind: "page" | "asset" }[] {
  const out: { href: string; text: string; kind: "page" | "asset" }[] = [];
  $("a[href]").each((_, el) => {
    const href = absoluteUrl($(el).attr("href") ?? "", base);
    if (!href) return;
    const text = ($(el).text() || $(el).attr("aria-label") || $(el).attr("title") || "").replace(/\s+/g, " ").trim();
    out.push({ href, text, kind: "page" });
  });
  $("img[src], script[src], link[rel='stylesheet'][href], source[src]").each((_, el) => {
    const raw = $(el).attr("src") || $(el).attr("href") || "";
    const href = absoluteUrl(raw, base);
    if (!href) return;
    out.push({ href, text: "", kind: "asset" });
  });
  return out;
}

export function findLegalLinks($: CheerioAPI, base: string): { impressum: string | null; datenschutz: string | null; widerruf: string | null } {
  let impressum: string | null = null;
  let datenschutz: string | null = null;
  let widerruf: string | null = null;
  $("a[href]").each((_, el) => {
    const href = absoluteUrl($(el).attr("href") ?? "", base);
    if (!href) return;
    const hay = `${$(el).text()} ${$(el).attr("aria-label") ?? ""} ${$(el).attr("title") ?? ""} ${href}`.toLowerCase();
    if (!impressum && /(impressum|imprint|legal notice|anbieterkennzeichnung)/.test(hay)) impressum = href;
    if (!datenschutz && /(datenschutz|privacy|data protection|datenschutzerkl)/.test(hay)) datenschutz = href;
    if (!widerruf && /(vertrag widerrufen|widerrufsbutton|widerruf erkl|withdraw contract|cancel contract)/.test(hay)) {
      widerruf = href;
    }
  });
  return { impressum, datenschutz, widerruf };
}
