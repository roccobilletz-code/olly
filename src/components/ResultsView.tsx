"use client";

import { useLang } from "./LanguageProvider";
import { ScoreRing } from "./ScoreRing";
import { StatusPill } from "./StatusPill";
import type { ModuleId, ScanResult } from "@/lib/types";

const MODULES: ModuleId[] = ["legal", "a11y", "links", "layout"];

export function ResultsView({ result }: { result: ScanResult }) {
  const { t, lang } = useLang();
  const moduleLabel: Record<ModuleId, string> = {
    legal: t.moduleLegal,
    a11y: t.moduleA11y,
    links: t.moduleLinks,
    layout: t.moduleLayout,
  };

  return (
    <div className="results">
      <div className="results-hero card">
        <ScoreRing score={result.score} label={t.scoreLabel} />
        <div>
          <p className="eyebrow">{result.finalUrl}</p>
          <h1>{t.scoreLabel}</h1>
          <p className="muted">
            {t.pages}: {result.pagesScanned.length} · {t.linksChecked}: {result.linksChecked} · {t.broken}:{" "}
            {result.brokenLinks.length}
          </p>
          <div className="module-scores">
            {MODULES.map((module) => (
              <div key={module}>
                <span>{moduleLabel[module]}</span>
                <strong>{result.moduleScores[module]}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="disclaimer">{t.disclaimer}</p>
      {MODULES.map((module) => (
        <section key={module} className="card module-block">
          <div className="module-head">
            <h2>{moduleLabel[module]}</h2>
            <strong>{result.moduleScores[module]}</strong>
          </div>
          <ul className="finding-list">
            {result.findings
              .filter((finding) => finding.module === module)
              .map((finding) => (
                <li key={finding.id}>
                  <div className="finding-top">
                    <StatusPill status={finding.status} />
                    <h3>{finding.title[lang]}</h3>
                  </div>
                  <p>{finding.detail[lang]}</p>
                  <p>
                    <strong>{t.fix}:</strong> {finding.fix[lang]}
                  </p>
                  {finding.evidence ? (
                    <p className="evidence">
                      {t.evidence}: {finding.evidence}
                    </p>
                  ) : null}
                </li>
              ))}
          </ul>
        </section>
      ))}
      {result.brokenLinks.length > 0 ? (
        <section className="card">
          <h2>{t.broken}</h2>
          <ul className="plain-list">
            {result.brokenLinks.map((link) => (
              <li key={link.url}>
                {link.status ?? "ERR"} · {link.url}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
