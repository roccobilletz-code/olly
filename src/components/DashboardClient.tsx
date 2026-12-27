"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLang } from "./LanguageProvider";
import type { AlertRow, ScanRow, SiteRow } from "@/lib/types";

type SiteView = SiteRow & { latest: ScanRow | null; history: ScanRow[] };

export function DashboardClient({
  sites,
  alerts,
  onReload,
}: {
  sites: SiteView[];
  alerts: AlertRow[];
  onReload: () => Promise<void>;
}) {
  const { t, lang, region, rp } = useLang();
  const router = useRouter();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function addSite(event: React.FormEvent) {
    event.preventDefault();
    setBusy("add");
    setError("");
    const response = await fetch("/api/sites", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, url }),
    });
    const data = (await response.json()) as { error?: string };
    setBusy("");
    if (!response.ok) {
      setError(data.error || t.failed);
      return;
    }
    setName("");
    setUrl("");
    await onReload();
  }

  async function rescan(siteId: string) {
    setBusy(siteId);
    setError("");
    const response = await fetch(`/api/sites/${siteId}/scan`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ region }) });
    const data = (await response.json()) as { scanId?: string; error?: string };
    setBusy("");
    if (!response.ok) {
      setError(data.error || t.failed);
      return;
    }
    if (data.scanId) router.push(rp(`/scan/${data.scanId}`));
    else await onReload();
  }

  async function rescanAll() {
    setBusy("all");
    setError("");
    const response = await fetch("/api/sites/scan-all", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ region }) });
    const data = (await response.json()) as { error?: string };
    setBusy("");
    if (!response.ok) {
      setError(data.error || t.failed);
      return;
    }
    await onReload();
  }

  async function removeSite(siteId: string) {
    setBusy(siteId);
    await fetch(`/api/sites/${siteId}`, { method: "DELETE" });
    setBusy("");
    await onReload();
  }

  return (
    <div className="stack">
      <div className="dash-toolbar">
        <div>
          <h1>{t.navDash}</h1>
          <p className="muted">{t.sampleNote}</p>
        </div>
        <button type="button" onClick={rescanAll} disabled={busy === "all"}>
          {busy === "all" ? t.scanning : t.rescanAll}
        </button>
      </div>

      <form className="card add-form" onSubmit={addSite}>
        <h2>{t.addSite}</h2>
        <div className="add-grid">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.siteName} />
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={t.siteUrl} required />
          <button type="submit" disabled={busy === "add"}>
            {t.add}
          </button>
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>

      <section className="card">
        <h2>{t.alerts}</h2>
        {alerts.length === 0 ? (
          <p className="muted">{t.noAlerts}</p>
        ) : (
          <ul className="plain-list">
            {alerts.map((alert) => (
              <li key={alert.id}>{lang === "de" ? alert.summary_de : alert.summary_en}</li>
            ))}
          </ul>
        )}
      </section>

      {sites.length === 0 ? <p>{t.emptyDash}</p> : null}

      <div className="site-grid">
        {sites.map((site) => (
          <article key={site.id} className="card site-card">
            <div className="site-top">
              <div>
                <h2>{site.name}</h2>
                <p className="muted">{site.url}</p>
              </div>
              {site.is_sample ? <span className="pill pill-info">{t.sample}</span> : null}
            </div>
            <p>
              {t.lastScan}: {site.latest?.score ?? t.never}
              {site.latest?.created_at ? ` · ${new Date(site.latest.created_at).toLocaleString(lang === "de" ? "de-DE" : "en-GB")}` : ""}
            </p>
            <div className="trend" aria-label={t.trend}>
              {site.history
                .slice()
                .reverse()
                .map((scan) => (
                  <span key={scan.id} style={{ height: `${Math.max(8, scan.score ?? 8)}%` }} title={String(scan.score ?? "")} />
                ))}
            </div>
            <div className="site-actions">
              <Link href={rp(`/dashboard/${site.id}`)}>{t.view}</Link>
              <Link href={rp(`/report/${site.id}`)}>{t.report}</Link>
              <button type="button" onClick={() => rescan(site.id)} disabled={busy === site.id}>
                {busy === site.id ? t.scanning : t.rescan}
              </button>
              <button type="button" className="ghost" onClick={() => removeSite(site.id)}>
                {t.remove}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
