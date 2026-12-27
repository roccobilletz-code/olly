"use client";

import Link from "next/link";
import { OwlMark } from "./OwlMark";
import { useLang } from "./LanguageProvider";

export function Footer() {
  const { t, rp } = useLang();
  return (
    <footer className="site-footer">
      <div className="wrap footer-inner">
        <div className="footer-brand">
          <OwlMark size={26} />
          <div>
            <strong>{t.brand}</strong>
            <p>
              {t.domain} · {t.contactEmail}
            </p>
          </div>
        </div>
        <p>{t.disclaimer}</p>
        <p>
          <Link href={rp("/impressum")}>{t.impressum}</Link>
          {" · "}
          <Link href={rp("/datenschutz")}>{t.privacy}</Link>
        </p>
      </div>
    </footer>
  );
}
