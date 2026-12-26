"use client";

import { useLang } from "@/components/LanguageProvider";

export default function DatenschutzPage() {
  const { t, lang } = useLang();
  return (
    <article className="card legal-page">
      <p className="todo">{t.todoBanner}</p>
      <h1>{lang === "de" ? "Datenschutzerklärung" : "Privacy policy"}</h1>
      {lang === "de" ? (
        <>
          <p>
            Verantwortliche Stelle: {t.brand}, {t.domain}, [TODO: Name und Anschrift]. Diese Vorlage beschreibt den
            technischen Betrieb des MVP und ersetzt keine fertige Datenschutzerklärung.
          </p>
          <h2>Welche Daten anfallen</h2>
          <p>
            Beim Live-Scan wird die eingegebene URL serverseitig abgerufen. Gespeichert werden Scan-Ergebnisse,
            überwachte Websites und Early-Access-Anfragen. Ein technisches Workspace-Cookie hält das Dashboard
            getrennt.
          </p>
          <h2>Zweck</h2>
          <p>Bereitstellung des Scanners, des Monitorings und der Warteliste.</p>
          <h2>Kontakt</h2>
          <p>{t.contactEmail}</p>
        </>
      ) : (
        <>
          <p>
            Controller: {t.brand}, {t.domain}, [TODO: name and address]. This placeholder describes the MVP and is not
            a finished privacy policy.
          </p>
          <h2>Data processed</h2>
          <p>
            A live scan fetches the entered URL on the server. Scan results, monitored websites, and early-access
            requests are stored. A technical workspace cookie keeps dashboards separate.
          </p>
          <h2>Contact</h2>
          <p>{t.contactEmail}</p>
        </>
      )}
    </article>
  );
}
