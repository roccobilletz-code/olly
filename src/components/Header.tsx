"use client";

import Link from "next/link";
import { useLang } from "./LanguageProvider";
import { OwlMark } from "./OwlMark";

export function Header() {
  const { t, lang, setLang } = useLang();
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link href="/" className="brand">
          <OwlMark size={36} />
          <span className="wordmark">{t.brand}</span>
        </Link>
        <nav className="nav">
          <Link href="/dashboard">{t.navDash}</Link>
          <Link href="/reports">{t.navReport}</Link>
          <Link href="/pricing">{t.navPricing}</Link>
          <div className="lang-toggle" role="group" aria-label="Language">
            <button type="button" className={lang === "de" ? "active" : ""} onClick={() => setLang("de")}>
              {t.langDe}
            </button>
            <span aria-hidden="true">|</span>
            <button type="button" className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>
              {t.langEn}
            </button>
          </div>
          <Link href="/#scanner" className="nav-cta">
            {t.navScan}
          </Link>
        </nav>
      </div>
    </header>
  );
}
