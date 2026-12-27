"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ResultsView } from "@/components/ResultsView";
import { useLang } from "@/components/LanguageProvider";
import type { ScanRow, SiteRow } from "@/lib/types";

export default function SiteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, lang, rp } = useLang();
  const [site, setSite] = useState<SiteRow | null>(null);
  const [history, setHistory] = useState<ScanRow[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/sites/${id}/detail`)
      .then(async (response) => {
        const data = (await response.json()) as { site?: SiteRow; history?: ScanRow[]; error?: string };
        if (!response.ok || !data.site) {
          setError(data.error || "Not found");
          return;
        }
        setSite(data.site);
        setHistory(data.history || []);
      })
      .catch(() => setError("Not found"));
  }, [id]);

  if (error) return <p>{error}</p>;
  if (!site) return <p>…</p>;
  const latest = history[0];

  return (
    <div className="stack">
      <p>
        <Link href={rp("/dashboard")}>{t.back}</Link>
      </p>
      <h1>{site.name}</h1>
      <p className="muted">
        {site.url}
        {site.is_sample ? ` · ${t.sample}` : ""}
      </p>
      <p>
        <Link href={rp(`/report/${site.id}`)}>{t.report}</Link>
      </p>
      <section className="card">
        <h2>{t.history}</h2>
        <ul className="plain-list">
          {history.map((scan) => (
            <li key={scan.id}>
              {scan.score ?? "—"} · {new Date(scan.created_at).toLocaleString(lang === "de" ? "de-DE" : "en-GB")}
              {scan.status === "completed" ? (
                <>
                  {" · "}
                  <Link href={rp(`/scan/${scan.id}`)}>{t.view}</Link>
                </>
              ) : (
                ` · ${scan.status}`
              )}
            </li>
          ))}
        </ul>
      </section>
      {latest?.result ? <ResultsView result={latest.result} /> : null}
    </div>
  );
}
