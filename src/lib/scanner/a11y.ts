import type { CheerioAPI } from "cheerio";
import type { Finding } from "../types";

function finding(
  id: string,
  status: Finding["status"],
  titleDe: string,
  titleEn: string,
  detailDe: string,
  detailEn: string,
  fixDe: string,
  fixEn: string,
  evidence?: string,
): Finding {
  return {
    id,
    module: "a11y",
    status,
    title: { de: titleDe, en: titleEn },
    detail: { de: detailDe, en: detailEn },
    fix: { de: fixDe, en: fixEn },
    evidence,
  };
}

export function runA11yChecks($: CheerioAPI): Finding[] {
  const findings: Finding[] = [];
  const lang = ($("html").attr("lang") || "").trim();
  findings.push(
    lang
      ? finding(
          "lang",
          "pass",
          "Sprachattribut gesetzt",
          "Language attribute set",
          `Das html-Element hat lang="${lang}".`,
          `The html element has lang="${lang}".`,
          "Die Sprache bei mehrsprachigen Shops pro Seite korrekt setzen.",
          "Set the language correctly on each page of a multilingual shop.",
          lang,
        )
      : finding(
          "lang",
          "fail",
          "Sprachattribut fehlt",
          "Language attribute missing",
          "Das html-Element hat kein lang-Attribut.",
          "The html element has no lang attribute.",
          'Zum Beispiel <html lang="de"> setzen.',
          'Set, for example, <html lang="de">.',
        ),
  );

  const title = $("title").first().text().trim();
  findings.push(
    title
      ? finding(
          "title",
          "pass",
          "Seitentitel vorhanden",
          "Page title present",
          `Titel: ${title.slice(0, 120)}`,
          `Title: ${title.slice(0, 120)}`,
          "Titel eindeutig und beschreibend halten.",
          "Keep the title unique and descriptive.",
        )
      : finding(
          "title",
          "fail",
          "Seitentitel fehlt",
          "Page title missing",
          "Es wurde kein title-Element gefunden.",
          "No title element was found.",
          "Jeder Seite einen eindeutigen Titel geben.",
          "Give every page a unique title.",
        ),
  );

  const images = $("img").toArray();
  const missingAlt = images.filter((el) => $(el).attr("alt") === undefined);
  if (images.length === 0) {
    findings.push(
      finding(
        "alt",
        "info",
        "Keine Bilder im HTML",
        "No images in HTML",
        "Auf der geladenen Seite wurden keine img-Elemente gefunden.",
        "No img elements were found on the loaded page.",
        "Nachträglich eingefügte Bilder ebenfalls mit Alt-Text versehen.",
        "Also give later-added images alt text.",
      ),
    );
  } else if (missingAlt.length === 0) {
    findings.push(
      finding(
        "alt",
        "pass",
        "Bilder haben Alt-Attribute",
        "Images have alt attributes",
        `${images.length} Bilder geprüft, alle haben ein alt-Attribut.`,
        `${images.length} images checked, all have an alt attribute.`,
        "Dekorative Bilder mit leerem alt=\"\" kennzeichnen, informative Bilder beschreiben.",
        "Mark decorative images with empty alt=\"\" and describe informative images.",
      ),
    );
  } else {
    findings.push(
      finding(
        "alt",
        missingAlt.length > 3 ? "fail" : "warn",
        "Bilder ohne Alt-Text",
        "Images missing alt text",
        `${missingAlt.length} von ${images.length} Bildern haben kein alt-Attribut.`,
        `${missingAlt.length} of ${images.length} images have no alt attribute.`,
        "Jedem Bild ein alt-Attribut geben. Dekorative Bilder erhalten alt=\"\".",
        "Give every image an alt attribute. Decorative images get alt=\"\".",
        missingAlt
          .slice(0, 5)
          .map((el) => $(el).attr("src") || "(ohne src)")
          .join(", "),
      ),
    );
  }

  const fields = $("input, select, textarea")
    .toArray()
    .filter((el) => {
      const type = ($(el).attr("type") || "text").toLowerCase();
      return !["hidden", "submit", "button", "reset", "image"].includes(type);
    });
  const unlabeled = fields.filter((el) => {
    const id = $(el).attr("id");
    const aria = $(el).attr("aria-label") || $(el).attr("aria-labelledby") || $(el).attr("title");
    const wrapped = $(el).closest("label").length > 0;
    const labelled = id ? $(`label[for="${id.replace(/"/g, "")}"]`).length > 0 : false;
    return !aria && !wrapped && !labelled;
  });
  if (fields.length === 0) {
    findings.push(
      finding(
        "labels",
        "info",
        "Keine Formularfelder im HTML",
        "No form fields in HTML",
        "Auf der geladenen Seite wurden keine sichtbaren Formularfelder gefunden.",
        "No visible form fields were found on the loaded page.",
        "Checkout- und Kontaktformulare separat prüfen.",
        "Check checkout and contact forms separately.",
      ),
    );
  } else if (unlabeled.length === 0) {
    findings.push(
      finding(
        "labels",
        "pass",
        "Formularfelder beschriftet",
        "Form fields labelled",
        `${fields.length} Felder haben ein Label oder eine ARIA-Beschriftung.`,
        `${fields.length} fields have a label or ARIA name.`,
        "Platzhalter nicht als einziges Label verwenden.",
        "Do not use placeholders as the only label.",
      ),
    );
  } else {
    findings.push(
      finding(
        "labels",
        "fail",
        "Formularfelder ohne Label",
        "Form fields missing labels",
        `${unlabeled.length} von ${fields.length} Feldern haben kein erkennbares Label.`,
        `${unlabeled.length} of ${fields.length} fields have no detectable label.`,
        "Jedes Feld mit einem sichtbaren label oder aria-label verbinden.",
        "Connect every field to a visible label or aria-label.",
      ),
    );
  }

  const headings = $("h1, h2, h3, h4, h5, h6")
    .toArray()
    .map((el) => Number((el.tagName || "h1").slice(1)));
  const h1Count = headings.filter((level) => level === 1).length;
  let skipped = false;
  for (let i = 1; i < headings.length; i += 1) {
    if (headings[i] > headings[i - 1] + 1) skipped = true;
  }
  if (h1Count === 1 && !skipped) {
    findings.push(
      finding(
        "headings",
        "pass",
        "Überschriftenstruktur wirkt stimmig",
        "Heading structure looks consistent",
        "Eine H1 und keine übersprungenen Ebenen gefunden.",
        "One H1 and no skipped levels were found.",
        "Überschriften für Struktur nutzen, nicht nur für Optik.",
        "Use headings for structure, not only for looks.",
      ),
    );
  } else {
    const issues: string[] = [];
    if (h1Count === 0) issues.push("keine H1");
    if (h1Count > 1) issues.push(`${h1Count} H1`);
    if (skipped) issues.push("übersprungene Ebene");
    findings.push(
      finding(
        "headings",
        h1Count === 0 ? "fail" : "warn",
        "Überschriftenhierarchie prüfen",
        "Check heading hierarchy",
        `Auffälligkeiten: ${issues.join(", ") || "unklar"}.`,
        `Issues: ${issues.join(", ") || "unclear"}.`,
        "Genau eine H1 verwenden und Ebenen nicht überspringen.",
        "Use exactly one H1 and do not skip levels.",
        issues.join(", "),
      ),
    );
  }

  const emptyControls = $("a, button")
    .toArray()
    .filter((el) => {
      const text = $(el).text().replace(/\s+/g, " ").trim();
      const name = $(el).attr("aria-label") || $(el).attr("title") || $(el).find("img[alt]").attr("alt") || "";
      return !text && !name.trim();
    });
  findings.push(
    emptyControls.length === 0
      ? finding(
          "empty-controls",
          "pass",
          "Links und Buttons haben Namen",
          "Links and buttons have names",
          "Keine leeren Links oder Buttons ohne zugänglichen Namen gefunden.",
          "No empty links or buttons without an accessible name were found.",
          "Icon-Buttons mit aria-label versehen.",
          "Give icon buttons an aria-label.",
        )
      : finding(
          "empty-controls",
          emptyControls.length > 4 ? "fail" : "warn",
          "Leere Links oder Buttons",
          "Empty links or buttons",
          `${emptyControls.length} Links oder Buttons haben keinen sichtbaren Text und keinen zugänglichen Namen.`,
          `${emptyControls.length} links or buttons have no visible text and no accessible name.`,
          "Sichtbaren Text oder aria-label ergänzen.",
          "Add visible text or an aria-label.",
        ),
  );

  const viewport = $('meta[name="viewport"]').attr("content") || "";
  const blocksZoom = /user-scalable\s*=\s*no/i.test(viewport) || /maximum-scale\s*=\s*1(\.0)?/i.test(viewport);
  if (!viewport) {
    findings.push(
      finding(
        "viewport",
        "warn",
        "Viewport-Meta fehlt",
        "Viewport meta missing",
        "Es wurde kein viewport-Meta-Tag gefunden.",
        "No viewport meta tag was found.",
        'Ein Viewport ohne Zoom-Sperre setzen, zum Beispiel width=device-width, initial-scale=1.',
        "Set a viewport without a zoom lock, for example width=device-width, initial-scale=1.",
      ),
    );
  } else if (blocksZoom) {
    findings.push(
      finding(
        "viewport",
        "fail",
        "Zoom eingeschränkt",
        "Zoom restricted",
        `Das Viewport-Tag schränkt Zoomen ein: ${viewport}`,
        `The viewport tag restricts zoom: ${viewport}`,
        "user-scalable=no und maximum-scale=1 entfernen.",
        "Remove user-scalable=no and maximum-scale=1.",
        viewport,
      ),
    );
  } else {
    findings.push(
      finding(
        "viewport",
        "pass",
        "Zoom nicht gesperrt",
        "Zoom not locked",
        "Das Viewport-Tag blockiert Zoomen nicht.",
        "The viewport tag does not block zoom.",
        "Zoom auch in Themes und Page-Buildern erlaubt lassen.",
        "Keep zoom allowed in themes and page builders.",
        viewport,
      ),
    );
  }

  return findings;
}
