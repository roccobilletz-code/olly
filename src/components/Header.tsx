"use client";

import Link from "next/link";
import { useLang } from "./LanguageProvider";
import { OwlMark } from "./OwlMark";

export function Header() {
  const { t, lang, setLang, region, setRegion, rp } = useLang();
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link href={rp("/")} className="brand">
          <OwlMark size={36} />
          <span className="wordmark">{t.brand}</span>
        </Link>
        <nav className="nav">
          <Link href={rp("/dashboard")}>{t.navDash}</Link>
          <Link href={rp("/reports")}>{t.navReport}</Link>
          <Link href={rp("/pricing")}>{t.navPricing}</Link>
          <div className="lang-toggle region-toggle" role="group" aria-label="Region">
            <button
              type="button"
              className={region === "us" ? "active" : ""}
              aria-pressed={region === "us"}
              onClick={() => setRegion("us")}
            >
              US
            </button>
            <span aria-hidden="true">|</span>
            <button
              type="button"
              className={region === "de" ? "active" : ""}
              aria-pressed={region === "de"}
              onClick={() => setRegion("de")}
            >
              DE
            </button>
          </div>
          {region === "de" ? (
            <div className="lang-toggle" role="group" aria-label="Language">
              <button type="button" className={lang === "de" ? "active" : ""} onClick={() => setLang("de")}>
                {t.langDe}
              </button>
              <span aria-hidden="true">|</span>
              <button type="button" className={lang === "en" ? "active" : ""} onClick={() => setLang("en")}>
                {t.langEn}
              </button>
            </div>
          ) : null}
          <Link href={rp("/#scanner")} className="nav-cta">
            {t.navScan}
          </Link>
        </nav>
      </div>
    </header>
  );
}
