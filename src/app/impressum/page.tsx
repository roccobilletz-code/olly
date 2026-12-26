"use client";

import { useLang } from "@/components/LanguageProvider";

export default function ImpressumPage() {
  const { t, lang } = useLang();
  return (
    <article className="card legal-page">
      <p className="todo">{t.todoBanner}</p>
      <h1>{t.impressum}</h1>
      {lang === "de" ? (
        <>
          <p>Angaben gemäß § 5 DDG</p>
          <p>
            {t.brand}
            <br />
            {t.domain}
            <br />
            [TODO: Firmenname]
            <br />
            [TODO: Straße und Hausnummer]
            <br />
            [TODO: PLZ und Ort]
          </p>
          <p>
            Vertreten durch: [TODO: Name]
            <br />
            Kontakt: {t.contactEmail} · [TODO: Telefon]
          </p>
          <p>Umsatzsteuer-ID: [TODO]</p>
        </>
      ) : (
        <>
          <p>Information according to German DDG rules</p>
          <p>
            {t.brand}
            <br />
            {t.domain}
            <br />
            [TODO: company name]
            <br />
            [TODO: street]
            <br />
            [TODO: postcode and city]
          </p>
          <p>
            Represented by: [TODO: name]
            <br />
            Contact: {t.contactEmail} · [TODO: phone]
          </p>
        </>
      )}
    </article>
  );
}
