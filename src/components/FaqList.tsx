"use client";

import { useLang } from "./LanguageProvider";

export function FaqList() {
  const { t } = useLang();
  return (
    <div className="faq-list">
      {t.faq.map((item) => (
        <details key={item.q} className="faq-item">
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}
