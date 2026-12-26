import type { CheerioAPI } from "cheerio";
import type { Finding } from "../types";
import type { SafeResponse } from "../safe-fetch";
import { findLegalLinks, visibleText } from "./html";

const TRACKER_PATTERNS: { id: string; re: RegExp }[] = [
  { id: "Google Tag Manager", re: /googletagmanager\.com|gtm\.js/i },
  { id: "Google Analytics", re: /google-analytics\.com|gtag\(|googletagmanager\.com\/gtag/i },
  { id: "Meta Pixel", re: /connect\.facebook\.net|fbq\(/i },
  { id: "Hotjar", re: /static\.hotjar\.com|hotjar\.com/i },
  { id: "Microsoft Clarity", re: /clarity\.ms/i },
  { id: "LinkedIn Insight", re: /snap\.licdn\.com|linkedin\.com\/px/i },
  { id: "TikTok Pixel", re: /analytics\.tiktok\.com/i },
  { id: "DoubleClick", re: /doubleclick\.net|googlesyndication\.com/i },
];

const CONSENT_PATTERNS = /cookiebot|usercentrics|consentmanager|borlabs|cookieyes|onetrust|klaro|ccm19|cookieconsent|osano|iubenda|complianz/i;

const SECURITY_HEADERS: { key: string; label: string }[] = [
  { key: "strict-transport-security", label: "Strict-Transport-Security" },
  { key: "content-security-policy", label: "Content-Security-Policy" },
  { key: "x-content-type-options", label: "X-Content-Type-Options" },
  { key: "referrer-policy", label: "Referrer-Policy" },
  { key: "permissions-policy", label: "Permissions-Policy" },
];

function finding(
  id: string,
  status: Finding["status"],
  titleDe: string,
  titleEn: string,
  detailDe: string,
  detailEn: string,
  fixDe: string,
  fixEn: string,
  evidence?: string,
): Finding {
  return {
    id,
    module: "legal",
    status,
    title: { de: titleDe, en: titleEn },
    detail: { de: detailDe, en: detailEn },
    fix: { de: fixDe, en: fixEn },
    evidence,
  };
}

export function runLegalChecks(page: SafeResponse, $: CheerioAPI, extraPages: { url: string; status: number; kind: string }[]): Finding[] {
  const findings: Finding[] = [];
  const html = page.body;
  const text = visibleText($).toLowerCase();
  const links = findLegalLinks($, page.finalUrl);
  const https = page.finalUrl.startsWith("https://");

  findings.push(
    https
      ? finding(
          "https",
          "pass",
          "HTTPS ist aktiv",
          "HTTPS is enabled",
          "Die Seite wurde über HTTPS geladen.",
          "The page was loaded over HTTPS.",
          "Zertifikat und Weiterleitung von HTTP auf HTTPS beibehalten.",
          "Keep the certificate valid and redirect HTTP to HTTPS.",
          page.finalUrl,
        )
      : finding(
          "https",
          "fail",
          "Kein HTTPS",
          "HTTPS missing",
          "Die Seite wird ohne HTTPS ausgeliefert. Für Shops ist eine verschlüsselte Verbindung Pflicht.",
          "The page is served without HTTPS. Shops need an encrypted connection.",
          "TLS-Zertifikat einrichten und alle Aufrufe auf HTTPS umleiten.",
          "Install a TLS certificate and redirect every request to HTTPS.",
          page.finalUrl,
        ),
  );

  const missingHeaders = SECURITY_HEADERS.filter((h) => !page.headers[h.key]).map((h) => h.label);
  const hasFrameGuard = Boolean(page.headers["x-frame-options"] || /frame-ancestors/i.test(page.headers["content-security-policy"] ?? ""));
  if (!hasFrameGuard) missingHeaders.push("X-Frame-Options or CSP frame-ancestors");
  if (missingHeaders.length === 0) {
    findings.push(
      finding(
        "headers",
        "pass",
        "Sicherheitsheader gesetzt",
        "Security headers present",
        "Die wichtigsten Schutzheader wurden in der Antwort gefunden.",
        "The main protective headers were found on the response.",
        "Header regelmäßig prüfen, besonders nach Hosting- oder CDN-Wechseln.",
        "Recheck headers after hosting or CDN changes.",
      ),
    );
  } else if (missingHeaders.length <= 2) {
    findings.push(
      finding(
        "headers",
        "warn",
        "Einzelne Sicherheitsheader fehlen",
        "Some security headers are missing",
        `Es fehlen: ${missingHeaders.join(", ")}.`,
        `Missing: ${missingHeaders.join(", ")}.`,
        "Die fehlenden Header serverseitig setzen, zum Beispiel HSTS, CSP und X-Content-Type-Options.",
        "Set the missing headers on the server, for example HSTS, CSP, and X-Content-Type-Options.",
        missingHeaders.join(", "),
      ),
    );
  } else {
    findings.push(
      finding(
        "headers",
        "fail",
        "Sicherheitsheader weitgehend fehlend",
        "Security headers largely missing",
        `Es fehlen: ${missingHeaders.join(", ")}.`,
        `Missing: ${missingHeaders.join(", ")}.`,
        "HSTS, CSP, X-Content-Type-Options, Referrer-Policy und einen Frame-Schutz ergänzen.",
        "Add HSTS, CSP, X-Content-Type-Options, Referrer-Policy, and frame protection.",
        missingHeaders.join(", "),
      ),
    );
  }

  findings.push(
    links.impressum
      ? finding(
          "impressum",
          "pass",
          "Impressum verlinkt",
          "Impressum linked",
          "Auf der geprüften Seite wurde ein Impressum-Link gefunden.",
          "An Impressum link was found on the scanned page.",
          "Den Link im Footer auf jeder Seite sichtbar halten.",
          "Keep the link visible in the footer of every page.",
          links.impressum,
        )
      : finding(
          "impressum",
          "fail",
          "Kein Impressum-Link gefunden",
          "No Impressum link found",
          "Im HTML der Startseite war kein Link mit Impressum, Imprint oder Anbieterkennzeichnung erkennbar.",
          "The homepage HTML had no link labelled Impressum, Imprint, or legal notice.",
          "Einen dauerhaft erreichbaren Impressum-Link im Footer ergänzen.",
          "Add a permanently reachable Impressum link in the footer.",
        ),
  );

  findings.push(
    links.datenschutz
      ? finding(
          "datenschutz",
          "pass",
          "Datenschutzerklärung verlinkt",
          "Privacy policy linked",
          "Ein Link zur Datenschutzerklärung oder Privacy Policy wurde gefunden.",
          "A privacy policy link was found.",
          "Den Link auf jeder Seite und vor Formularen erreichbar halten.",
          "Keep the link reachable on every page and before forms.",
          links.datenschutz,
        )
      : finding(
          "datenschutz",
          "fail",
          "Keine Datenschutzerklärung verlinkt",
          "No privacy policy linked",
          "Im HTML war kein Link zur Datenschutzerklärung erkennbar.",
          "No privacy policy link was visible in the HTML.",
          "Die Datenschutzerklärung im Footer und bei Datenerhebungen verlinken.",
          "Link the privacy policy in the footer and wherever data is collected.",
        ),
  );

  const widerrufText = /(vertrag widerrufen|widerrufsbutton|vertrag hier widerrufen|withdraw(?:al)? contract)/i.test(
    `${text} ${html}`,
  );
  const widerrufControl = $("a, button, [role='button']")
    .toArray()
    .some((el) => {
      const label = `${$(el).text()} ${$(el).attr("aria-label") ?? ""} ${$(el).attr("href") ?? ""} ${$(el).attr("id") ?? ""}`.toLowerCase();
      return /(vertrag widerrufen|widerrufsbutton|widerruf)/.test(label) && !/widerrufsbelehrung|widerrufsrecht/.test(label);
    });

  if (widerrufText || widerrufControl || links.widerruf) {
    findings.push(
      finding(
        "widerruf",
        "pass",
        "Widerrufsfunktion erkennbar",
        "Withdrawal control detected",
        "Im HTML wurde ein Hinweis oder Steuerelement für „Vertrag widerrufen“ gefunden. Das ist ein technischer Treffer, keine rechtliche Bewertung.",
        "The HTML contains a “Vertrag widerrufen” hint or control. This is a technical match, not a legal assessment.",
        "Prüfen, ob der Button gut sichtbar, eindeutig beschriftet und ohne Login erreichbar ist.",
        "Check that the control is easy to find, clearly labelled, and reachable without login.",
        links.widerruf ?? "Vertrag widerrufen",
      ),
    );
  } else if (/widerruf/.test(text) || /widerruf/.test(html.toLowerCase())) {
    findings.push(
      finding(
        "widerruf",
        "warn",
        "Widerruf erwähnt, Button unklar",
        "Withdrawal mentioned, button unclear",
        "Es gibt Hinweise auf Widerruf, aber kein klar beschriftetes Steuerelement „Vertrag widerrufen“.",
        "Withdrawal is mentioned, but no clearly labelled “Vertrag widerrufen” control was found.",
        "Ab Juni 2026 einen gut sichtbaren Widerrufsbutton mit der Beschriftung „Vertrag widerrufen“ prüfen und ergänzen.",
        "From June 2026, check for and add a visible withdrawal button labelled “Vertrag widerrufen”.",
      ),
    );
  } else {
    findings.push(
      finding(
        "widerruf",
        "fail",
        "Kein Widerrufsbutton gefunden",
        "No withdrawal button found",
        "Im ausgelieferten HTML wurde weder „Vertrag widerrufen“ noch ein vergleichbares Steuerelement gefunden.",
        "The delivered HTML contained neither “Vertrag widerrufen” nor a comparable control.",
        "Einen sichtbaren Widerrufsbutton ergänzen und die Funktion mit dem Bestellprozess verbinden. Keine Rechtsberatung.",
        "Add a visible withdrawal button and connect it to the order flow. Not legal advice.",
      ),
    );
  }

  const trackers = TRACKER_PATTERNS.filter((t) => t.re.test(html)).map((t) => t.id);
  const consent = CONSENT_PATTERNS.test(html);
  if (trackers.length === 0) {
    findings.push(
      finding(
        "trackers",
        "pass",
        "Keine bekannten Tracker im HTML",
        "No known trackers in HTML",
        "Im initialen HTML wurden keine typischen Analyse- oder Werbe-Skripte gefunden.",
        "The initial HTML contained no typical analytics or advertising scripts.",
        "Neue Tags nur nach Einwilligung laden und regelmäßig erneut prüfen.",
        "Load new tags only after consent and recheck regularly.",
      ),
    );
  } else if (consent) {
    findings.push(
      finding(
        "trackers",
        "warn",
        "Tracker und Consent-Tool gefunden",
        "Trackers and a consent tool found",
        `Gefunden: ${trackers.join(", ")}. Ein Consent-Hinweis ist im HTML, die tatsächliche Sperre vor Einwilligung kann dieser Check nicht ausführen.`,
        `Found: ${trackers.join(", ")}. A consent hint is in the HTML; this check cannot execute the page to prove blocking before consent.`,
        "Im Browser ohne Einwilligung prüfen, dass Tracker-Requests erst nach Zustimmung starten.",
        "In a browser without consent, confirm tracker requests start only after approval.",
        trackers.join(", "),
      ),
    );
  } else {
    findings.push(
      finding(
        "trackers",
        "fail",
        "Tracker ohne erkennbares Consent-Tool",
        "Trackers without a visible consent tool",
        `Im initialen HTML wurden Tracker gefunden: ${trackers.join(", ")}. Ein Consent-Manager war nicht erkennbar.`,
        `Trackers were found in the initial HTML: ${trackers.join(", ")}. No consent manager was visible.`,
        "Tracker erst nach Einwilligung laden und ein Consent-Tool einbinden.",
        "Load trackers only after consent and add a consent tool.",
        trackers.join(", "),
      ),
    );
  }

  const googleFonts = /fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(html);
  findings.push(
    googleFonts
      ? finding(
          "fonts",
          "fail",
          "Externe Google Fonts im HTML",
          "External Google Fonts in HTML",
          "Die Seite lädt Schriften von fonts.googleapis.com oder fonts.gstatic.com.",
          "The page loads fonts from fonts.googleapis.com or fonts.gstatic.com.",
          "Schriften lokal hosten oder eine datenschutzfreundliche Alternative nutzen.",
          "Host fonts locally or use a privacy-friendlier alternative.",
        )
      : finding(
          "fonts",
          "pass",
          "Keine externen Google Fonts",
          "No external Google Fonts",
          "Im HTML wurden keine Google-Fonts-Hosts gefunden.",
          "No Google Fonts hosts were found in the HTML.",
          "Auch Theme- und Plugin-Updates auf externe Schriftquellen prüfen.",
          "Also check theme and plugin updates for external font sources.",
        ),
  );

  for (const extra of extraPages) {
    const ok = extra.status >= 200 && extra.status < 400;
    findings.push(
      finding(
        `legal-page-${extra.kind}`,
        ok ? "pass" : "fail",
        ok ? `${extra.kind} erreichbar` : `${extra.kind} nicht erreichbar`,
        ok ? `${extra.kind} reachable` : `${extra.kind} not reachable`,
        ok
          ? `Die verlinkte Seite antwortete mit Status ${extra.status}.`
          : `Die verlinkte Seite antwortete mit Status ${extra.status}.`,
        ok
          ? `The linked page responded with status ${extra.status}.`
          : `The linked page responded with status ${extra.status}.`,
        "Tote oder umgeleitete Pflichtseiten reparieren und im Footer aktuell halten.",
        "Repair dead or looping mandatory pages and keep footer links current.",
        extra.url,
      ),
    );
  }

  return findings;
}
