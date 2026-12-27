"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MarkerCircle } from "./MarkerCircle";
import { OwlMark } from "./OwlMark";
import { useLang } from "./LanguageProvider";
import type { CheckStatus, Finding, ScanResult } from "@/lib/types";

type RowTone = "pass" | "warn" | "fail";

type PreviewRow = {
  label: string;
  status: string;
  tone: RowTone;
  bars: number[];
};

function statusLabel(score: number, t: { protected: string; attention: string; atRisk: string }) {
  if (score >= 85) return t.protected;
  if (score >= 70) return t.attention;
  return t.atRisk;
}

function worst(findings: Finding[], ids: string[]): CheckStatus {
  const matched = findings.filter((finding) => ids.includes(finding.id) || ids.some((id) => finding.id.startsWith(id)));
  if (matched.some((finding) => finding.status === "fail")) return "fail";
  if (matched.some((finding) => finding.status === "warn")) return "warn";
  return "pass";
}

function toneOf(status: CheckStatus): RowTone {
  if (status === "fail") return "fail";
  if (status === "warn") return "warn";
  return "pass";
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function barsFor(score: number) {
  return [0.42, 0.58, 0.5, 0.72, 0.64, 0.8, Math.max(0.28, score / 100)].map((value) => Math.round(value * 100));
}

export function HomeScanner() {
  const { t, region, rp } = useLang();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [scanId, setScanId] = useState("");
  const [result, setResult] = useState<ScanResult | null>(null);

  useEffect(() => {
    setResult(null);
    setScanId("");
    setError("");
  }, [region]);

  const previewRows = useMemo<PreviewRow[]>(
    () => [
      { label: t.rowWithdrawal, status: t.statusVerified, tone: "pass", bars: barsFor(96) },
      { label: t.rowCookies, status: t.statusLeaksNone, tone: "pass", bars: barsFor(94) },
      { label: t.rowImpressum, status: t.statusImpressumOk, tone: "pass", bars: barsFor(92) },
      { label: t.rowA11y, status: t.statusBfsgWarn, tone: "warn", bars: barsFor(78) },
      { label: t.rowLinks, status: t.statusLinksNone, tone: "pass", bars: barsFor(98) },
    ],
    [t],
  );

  const liveRows = useMemo<PreviewRow[] | null>(() => {
    if (!result) return null;
    if (region === "us" || result.region === "us") {
      const count = (prefix: string) =>
        result.findings.filter((finding) => finding.id.startsWith(prefix) && (finding.status === "fail" || finding.status === "warn")).length;
      const group = (label: string, prefix: string, ids: string[], okText: string): PreviewRow => {
        const status = worst(result.findings, ids);
        const issues = count(prefix);
        return {
          label,
          status: issues === 0 ? okText : issues === 1 ? "1 issue" : issues + " issues",
          tone: toneOf(status),
          bars: barsFor(status === "pass" ? 94 : status === "warn" ? 72 : 52),
        };
      };
      const broken = result.brokenLinks.length;
      return [
        group(t.rowWithdrawal, "us-ada-", ["us-ada-"], "WCAG basics OK"),
        group(t.rowCookies, "us-ccpa-", ["us-ccpa-"], t.statusLeaksNone),
        group(t.rowImpressum, "us-ftc-", ["us-ftc-"], t.statusImpressumOk),
        group(t.rowA11y, "us-sec-", ["us-sec-", "us-cookie-", "us-dmca-"], "OK"),
        {
          label: t.rowLinks,
          status: broken === 0 ? t.statusLinksNone : broken + " " + t.statusLinks,
          tone: broken === 0 ? "pass" : "fail",
          bars: barsFor(result.moduleScores.links),
        },
      ];
    }
    const withdrawal = worst(result.findings, ["widerruf"]);
    const cookies = worst(result.findings, ["trackers", "fonts"]);
    const legal = worst(result.findings, ["impressum", "datenschutz", "legal-page-"]);
    const a11yIssues = result.findings.filter((finding) => finding.module === "a11y" && finding.status !== "pass" && finding.status !== "info").length;
    const broken = result.brokenLinks.length;
    return [
      {
        label: t.rowWithdrawal,
        status: withdrawal === "pass" ? t.statusVerified : withdrawal === "warn" ? t.statusUnclear : t.statusMissing,
        tone: toneOf(withdrawal),
        bars: barsFor(result.moduleScores.legal),
      },
      {
        label: t.rowCookies,
        status: cookies === "pass" ? t.statusLeaksNone : `1 ${t.statusLeaks}`,
        tone: toneOf(cookies),
        bars: barsFor(cookies === "pass" ? 96 : 62),
      },
      {
        label: t.rowImpressum,
        status: legal === "pass" ? t.statusImpressumOk : t.statusImpressumGap,
        tone: toneOf(legal),
        bars: barsFor(legal === "pass" ? 94 : 58),
      },
      {
        label: t.rowA11y,
        status:
          a11yIssues === 0
            ? t.statusBfsgNone
            : a11yIssues === 1
              ? t.statusBfsgWarn
              : `${a11yIssues} ${t.statusBfsgWarns}`,
        tone: a11yIssues === 0 ? "pass" : "warn",
        bars: barsFor(result.moduleScores.a11y),
      },
      {
        label: t.rowLinks,
        status: broken === 0 ? t.statusLinksNone : `${broken} ${t.statusLinks}`,
        tone: broken === 0 ? "pass" : "fail",
        bars: barsFor(result.moduleScores.links),
      },
    ];
  }, [result, t, region]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, region }),
      });
      const data = (await response.json()) as { scanId?: string; error?: string };
      if (!response.ok || !data.scanId) {
        setError(data.error || t.failed);
        return;
      }
      const detail = await fetch(`/api/scans/${data.scanId}`);
      const payload = (await detail.json()) as { result?: ScanResult; error?: string };
      if (!detail.ok || !payload.result) {
        setError(payload.error || t.failed);
        return;
      }
      setScanId(data.scanId);
      setResult(payload.result);
    } catch {
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  }

  const rows = liveRows ?? previewRows;
  const site = result ? hostOf(result.finalUrl || result.url) : t.previewSite;
  const score = result?.score ?? 94;
  const badge = `${score} / 100 · ${statusLabel(score, t)}`;
  const pdfHref = result && scanId ? `/scan/${scanId}` : "/reports";

  return (
    <div id="scanner" className="hero-split">
      <div className="hero-copy">
        <p className="hero-badge">{t.heroEyebrow}</p>
        <h1>
          {t.heroTitleBefore}
          <span className="circled-word">
            {t.heroTitleMark}
            <MarkerCircle />
          </span>
          {t.heroTitleAfter}
        </h1>
        <p className="lead">{t.heroLead}</p>
        <form className="scan-form" onSubmit={onSubmit}>
          <label className="sr-only" htmlFor="scan-url">
            URL
          </label>
          <input
            id="scan-url"
            name="url"
            type="text"
            inputMode="url"
            autoComplete="url"
            placeholder={t.scanPlaceholder}
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            required
          />
          <button type="submit" disabled={busy}>
            {busy ? t.scanning : t.scanCta}
          </button>
        </form>
        {error ? <p className="form-error">{error}</p> : <p className="scan-helper">{t.scanHelper}</p>}
        <p className="scan-hint">{t.scanHint}</p>
        <p className="disclaimer">{t.disclaimer}</p>
      </div>

      <div className="hero-preview">
        <article className={`preview-card${busy ? " is-busy" : ""}${result ? " is-live" : ""}`}>
          <header className="preview-bar">
            <div className="preview-brand">
              <OwlMark size={18} tone="white" />
              <span>Olly</span>
            </div>
            <div className="preview-tabs">
              <span className="active">
                <i />
                {t.previewMonitors}
              </span>
              <span>{t.previewReports}</span>
            </div>
            <span className="preview-workspace">{t.previewWorkspace}</span>
          </header>
          <div className="preview-body">
            <div className="preview-site">
              <div>
                <span className="live-dot" />
                <strong>{site}</strong>
                {!result ? <em>{t.previewBadge}</em> : null}
              </div>
              <span className={`status-pill ${score >= 85 ? "pass" : score >= 70 ? "warn" : "fail"}`}>{badge}</span>
            </div>
            <ul className="preview-rows">
              {rows.map((row) => (
                <li key={row.label}>
                  <span className={`row-dot ${row.tone}`} />
                  <span className="row-label">{row.label}</span>
                  <span className="spark" aria-hidden="true">
                    {row.bars.map((height, index) => (
                      <i key={index} style={{ height: `${height}%` }} />
                    ))}
                  </span>
                  <span className={`status-pill ${row.tone}`}>
                    {row.status} {row.tone === "pass" ? "✓" : "⚠"}
                  </span>
                </li>
              ))}
            </ul>
            <div className="preview-actions">
              <Link href={result && scanId ? rp(pdfHref) : rp("/reports")} className="pdf-link">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 1.5h5.2L12.5 5v9.5H4V1.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M9 1.5V5h3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
                {t.proofPdf}
              </Link>
            </div>
          </div>
        </article>
        <div className="carousel-dots" aria-hidden="true">
          <span className="active" />
          <span />
          <span />
        </div>
        <div className="trust-pills">
          <span>{t.trustEu}</span>
          <span>{t.trustGdpr}</span>
          <span>{t.trustAvv}</span>
          <span>{t.trustPixels}</span>
        </div>
      </div>
    </div>
  );
}
