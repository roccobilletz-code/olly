"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import type { ScanRow, SiteRow } from "@/lib/types";

type SiteView = SiteRow & { latest: ScanRow | null };

export default function ReportsPage() {
  const { t, rp, region } = useLang();
  const [sites, setSites] = useState<SiteView[] | null>(null);

  useEffect(() => {
    void fetch(`/api/dashboard?region=${region}`)
      .then((response) => response.json())
      .then((data: { sites: SiteView[] }) => setSites(data.sites || []));
  }, [region]);

  if (!sites) return <p>…</p>;

  return (
    <div className="stack">
      <h1>{t.reportsTitle}</h1>
      <p className="muted">{t.reportsLead}</p>
      <div className="site-grid">
        {sites.map((site) => (
          <article key={site.id} className="card">
            <h2>{site.name}</h2>
            <p className="muted">{site.url}</p>
            {site.is_sample ? <span className="pill pill-info">{t.sample}</span> : null}
            <p>
              {t.scoreLabel}: {site.latest?.score ?? t.never}
            </p>
            <Link href={rp(`/report/${site.id}`)} className="button-link">
              {t.report}
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
