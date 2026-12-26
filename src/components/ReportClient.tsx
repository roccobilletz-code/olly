"use client";

import { useState } from "react";
import { useLang } from "./LanguageProvider";
import { ResultsView } from "./ResultsView";
import type { ScanResult, SiteRow } from "@/lib/types";

export function ReportClient({ site, result }: { site: SiteRow; result: ScanResult | null }) {
  const { t, lang } = useLang();
  const [agency, setAgency] = useState("");

  return (
    <div className="report">
      <div className="report-toolbar no-print">
        <label>
          {t.agencyName}
          <input value={agency} onChange={(e) => setAgency(e.target.value)} />
        </label>
        <button type="button" onClick={() => window.print()}>
          {t.print}
        </button>
      </div>
      <article className="card report-sheet">
        <p className="eyebrow">{agency || t.brand}</p>
        <h1>{t.reportTitle}</h1>
        <p>{t.reportLead}</p>
        <p>
          <strong>{site.name}</strong> · {site.url}
          {site.is_sample ? ` · ${t.sample}` : ""}
        </p>
        <p className="muted">
          {t.generated}: {new Date().toLocaleString(lang === "de" ? "de-DE" : "en-GB")}
        </p>
        <p className="disclaimer">{t.disclaimer}</p>
        {result ? <ResultsView result={result} /> : <p>{t.never}</p>}
      </article>
    </div>
  );
}
