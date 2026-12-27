import type { CheerioAPI } from "cheerio";
import { safeFetch, type SafeResponse } from "../safe-fetch";
import type { Finding, ModuleId } from "../types";
import { absoluteUrl, loadHtml, visibleText } from "./html";

type Status = Finding["status"];

function f(
  id: string,
  module: ModuleId,
  status: Status,
  title: string,
  detail: string,
  fix: string,
  evidence?: string,
): Finding {
  return { id, module, status, title: { de: title, en: title }, detail: { de: detail, en: detail }, fix: { de: fix, en: fix }, evidence };
}

type Anchor = { href: string; text: string; hay: string; modal: boolean };

function anchors($: CheerioAPI, base: string): Anchor[] {
  const out: Anchor[] = [];
  $("a, button").each((_, el) => {
    const raw = $(el).attr("href") ?? "";
    const href = absoluteUrl(raw, base) ?? "";
    const text = ($(el).text() || "").replace(/\s+/g, " ").trim();
    const modalAttrs = ($(el).attr("aria-controls") ?? "") + " " + ($(el).attr("@click") ?? "") + " " + ($(el).attr("data-target") ?? "");
    const hay = (text + " " + ($(el).attr("aria-label") ?? "") + " " + ($(el).attr("title") ?? "") + " " + raw + " " + modalAttrs).toLowerCase();
    // Policy dialogs (e.g. Shopify/Vue footers) use <a role="button" @click="openModal(...)"> without href.
    const isModal = /modal|dialog|policy|terms|privacy|shipping/i.test(hay) && text.length > 0;
    if (!href && !isModal && !(el as { tagName?: string }).tagName?.toLowerCase().includes("button")) return;
    out.push({ href, text, hay, modal: isModal });
  });
  return out;
}

function findLink(list: Anchor[], re: RegExp, prefer?: RegExp, exclude?: RegExp): Anchor | null {
  const hits = list.filter((a) => (a.href || a.modal) && re.test(a.hay) && !(exclude && exclude.test(a.hay)));
  if (hits.length === 0) return null;
  if (prefer) {
    const strong = hits.find((a) => prefer.test((a.text + " " + a.href).toLowerCase()));
    if (strong) return strong;
    // Only accept weaker matches (e.g. promo banners) when nothing better exists and the link text is policy-like.
    return hits.find((a) => /polic|info|faq|help|details/.test((a.text + " " + a.href).toLowerCase())) ?? null;
  }
  return hits.find((a) => a.href) ?? hits[0];
}

type PageCheck = { url: string; status: number; text: string };

async function fetchPage(url: string): Promise<PageCheck> {
  try {
    const res = await safeFetch(url, { timeoutMs: 7000, maxBytes: 4_000_000 });
    let text = "";
    try {
      text = visibleText(loadHtml(res.body)).toLowerCase();
    } catch {
      text = res.body.toLowerCase();
    }
    return { url: res.finalUrl, status: res.status, text };
  } catch {
    return { url, status: 0, text: "" };
  }
}

const OPT_OUT_RE = /do not sell or share|do not sell my|don.t sell my|do not share my personal|your privacy choices|privacy choices|opt[- ]out of (the )?(sale|sharing)|limit the use of my sensitive/i;
const STATE_PRIVACY_RE = /california|ccpa|cpra|virginia|colorado|connecticut|utah|texas|oregon|montana|state privacy|u\.s\. state|us state|residents of/i;

export async function runUsChecks(
  page: SafeResponse,
  $: CheerioAPI,
): Promise<{ findings: Finding[]; pagesScanned: string[] }> {
  const findings: Finding[] = [];
  const pagesScanned: string[] = [];
  const base = page.finalUrl;
  const html = page.body;
  const text = visibleText($);
  const lower = text.toLowerCase();
  const links = anchors($, base);

  // ---------- 1. ADA / WCAG 2.1 AA accessibility ----------
  const lang = ($("html").attr("lang") || $("html").attr("xml:lang") || "").trim();
  findings.push(
    lang
      ? f("us-ada-lang", "a11y", "pass", "Page language declared", 'The <html> element declares lang="' + lang + '" (WCAG 3.1.1 Language of Page).', "Keep the language attribute accurate on every page.", lang)
      : f("us-ada-lang", "a11y", "fail", "Missing <html lang> attribute", "The page does not declare its language. Screen readers may mispronounce content, a WCAG 2.1 A failure (3.1.1) commonly cited in ADA Title III website demand letters.", 'Add a lang attribute to the root element, e.g. <html lang="en">.'),
  );

  const h1s = $("h1").length;
  findings.push(
    h1s === 1
      ? f("us-ada-h1", "a11y", "pass", "Main heading (H1) present", "The page has one H1 heading, which helps screen-reader users navigate (WCAG 1.3.1 / 2.4.6).", "Keep a single descriptive H1 per page.")
      : h1s > 1
        ? f("us-ada-h1", "a11y", "warn", "Multiple H1 headings", "The page has " + h1s + " H1 headings. Multiple top-level headings can confuse assistive-technology users.", "Use one descriptive H1 and structure the rest as H2/H3.", h1s + " h1 elements")
        : f("us-ada-h1", "a11y", "warn", "No H1 heading found", "No <h1> was found in the server-rendered HTML. Missing heading structure is a frequent WCAG issue raised in ADA website accessibility complaints.", "Add one descriptive <h1> that names the page."),
  );

  const images = $("img").toArray();
  const missingAlt = images.filter((el) => $(el).attr("alt") === undefined && !$(el).attr("aria-label") && $(el).attr("role") !== "presentation");
  const ratio = images.length ? missingAlt.length / images.length : 0;
  const pct = Math.round(ratio * 100);
  if (images.length === 0) {
    findings.push(f("us-ada-alt", "a11y", "info", "No <img> elements in HTML", "No images were found in the server-rendered HTML; images loaded later by scripts are not evaluated.", "Check images rendered client-side manually."));
  } else if (missingAlt.length === 0) {
    findings.push(f("us-ada-alt", "a11y", "pass", "All images have alt text", images.length + " images checked, all have an alt attribute (WCAG 1.1.1 Non-text Content).", 'Give new images alt text too; decorative images use alt="".', "0 / " + images.length + " missing"));
  } else {
    findings.push(
      f(
        "us-ada-alt",
        "a11y",
        ratio > 0.25 ? "fail" : "warn",
        "Images missing alt text",
        missingAlt.length + " of " + images.length + " images (" + pct + "%) have no alt attribute. Missing alt text is one of the most commonly alleged WCAG failures in ADA Title III demand letters against online stores.",
        'Add descriptive alt text to informative images and alt="" to decorative ones.',
        missingAlt.slice(0, 3).map((el) => $(el).attr("src") ?? "").filter(Boolean).join(", ") || missingAlt.length + "/" + images.length,
      ),
    );
  }

  const fields = $("input, select, textarea").toArray().filter((el) => {
    const type = ($(el).attr("type") || "").toLowerCase();
    return !["hidden", "submit", "button", "reset", "image"].includes(type);
  });
  const unlabeledFields = fields.filter((el) => {
    const id = $(el).attr("id");
    const aria = $(el).attr("aria-label") || $(el).attr("aria-labelledby") || $(el).attr("title");
    const wrapped = $(el).closest("label").length > 0;
    let labelled = false;
    if (id) {
      try {
        labelled = $("label[for=\"" + id.replace(/"/g, "") + "\"]").length > 0;
      } catch {
        labelled = false;
      }
    }
    return !aria && !wrapped && !labelled;
  });
  const buttons = $("button, [role='button'], input[type='submit'], input[type='button']").toArray();
  const unlabeledButtons = buttons.filter((el) => {
    const tag = (el as { tagName?: string }).tagName?.toLowerCase();
    const label = tag === "input" ? $(el).attr("value") : $(el).text();
    const imgAlt = $(el).find("img[alt]").toArray().some((img) => ($(img).attr("alt") || "").trim());
    return !(label || "").trim() && !$(el).attr("aria-label") && !$(el).attr("aria-labelledby") && !$(el).attr("title") && !imgAlt;
  });
  const unlabeledTotal = unlabeledFields.length + unlabeledButtons.length;
  findings.push(
    unlabeledTotal === 0
      ? f("us-ada-labels", "a11y", "pass", "Form controls and buttons are labelled", fields.length + " form fields and " + buttons.length + " buttons checked; each has an accessible name (WCAG 1.3.1, 3.3.2, 4.1.2).", "Keep labels associated with new fields and icon-only buttons.")
      : f(
          "us-ada-labels",
          "a11y",
          unlabeledTotal > 3 ? "fail" : "warn",
          "Unlabelled form controls or buttons",
          unlabeledFields.length + " of " + fields.length + " form fields and " + unlabeledButtons.length + " of " + buttons.length + " buttons have no label or accessible name. Screen-reader users cannot tell what these controls do, a common ADA / WCAG complaint.",
          "Associate a <label> with each field and give icon-only buttons an aria-label.",
          unlabeledFields.length + " fields, " + unlabeledButtons.length + " buttons",
        ),
  );

  const a11yLink = findLink(links, /accessibility/);
  findings.push(
    a11yLink
      ? f("us-ada-statement", "a11y", "pass", "Accessibility statement linked", "An accessibility link was found, a good-faith signal often recommended for ADA website compliance.", "Keep the statement current and include a contact method for accessibility issues.", a11yLink.href || a11yLink.text)
      : f("us-ada-statement", "a11y", "warn", "No accessibility statement found", "No link to an accessibility statement or accessibility page was found. While not strictly mandated for private businesses, a statement with a contact channel shows good faith and helps resolve ADA complaints before they escalate.", "Publish an accessibility statement (e.g. commitment to WCAG 2.1 AA) and link it in the footer."),
  );

  // ---------- 2. CCPA / CPRA privacy & opt-out ----------
  const privacyLink = findLink(links, /privacy/, /privacy (policy|notice|statement)/, /privacy choices|do not sell|youronlinechoices|adchoices/);
  const privacyModal = links.some((a) => a.modal && /privacy (policy|notice)/.test(a.hay));
  const optOutLink = links.find((a) => OPT_OUT_RE.test(a.hay)) ?? null;
  const termsLink = findLink(links, /terms (of (service|use|sale)|and conditions|& conditions|of purchase)|\bterms\b|conditions of use/, /terms|conditions/);
  const refundLink = findLink(links, /refund|returns?\b|exchange policy/, /refund|return|exchange/);
  const shippingLink = findLink(links, /shipping|delivery (policy|information|info)/, /shipping (policy|info|information)|delivery (policy|information|info)|\/shipping|shipping-policy|shipping_policy/);
  const contactLink = findLink(links, /contact/, /contact/);
  const dmcaLink = findLink(links, /dmca|copyright/);

  const targets = new Map<string, string>();
  for (const link of [privacyLink, termsLink, refundLink, shippingLink, contactLink, optOutLink]) {
    if (link?.href && !targets.has(link.href)) targets.set(link.href, "policy");
  }
  const fetched = new Map<string, PageCheck>();
  await Promise.all(
    [...targets.keys()].slice(0, 6).map(async (href) => {
      const res = await fetchPage(href);
      fetched.set(href, res);
      pagesScanned.push(res.url);
    }),
  );
  const pageFor = (link: Anchor | null) => (link?.href ? fetched.get(link.href) ?? null : null);
  const ok = (p: PageCheck | null) => Boolean(p && ((p.status >= 200 && p.status < 400) || p.status === 403 || p.status === 429 || p.status === 999));

  const privacyPage = pageFor(privacyLink);
  if (privacyLink?.modal || (!privacyLink && privacyModal)) {
    findings.push(f("us-ccpa-privacy", "legal", "pass", "Privacy Policy available", "A privacy policy link was found; it opens the policy in an on-page dialog.", "Review the policy at least yearly and after adding new trackers or vendors.", privacyLink?.text));
  } else if (!privacyLink) {
    findings.push(f("us-ccpa-privacy", "legal", "fail", "No Privacy Policy link found", "No link to a privacy policy was found on the homepage. The CCPA/CPRA requires covered businesses to provide a privacy notice, and CalOPPA requires commercial websites collecting personal information from Californians to post a privacy policy.", "Publish a privacy policy and link it in the footer of every page."));
  } else if (privacyLink.href && !ok(privacyPage)) {
    findings.push(f("us-ccpa-privacy", "legal", "fail", "Privacy Policy link is broken", "A privacy policy link was found but it responded with " + (privacyPage?.status ? "HTTP " + privacyPage.status : "no response") + ".", "Fix the privacy policy link so it returns HTTP 200.", privacyLink.href));
  } else {
    findings.push(f("us-ccpa-privacy", "legal", "pass", "Privacy Policy reachable", "A privacy policy link was found and loads successfully.", "Review the policy at least yearly and after adding new trackers or vendors.", privacyLink.href || privacyLink.text));
  }

  const privacyText = lower + " " + (privacyPage?.text ?? "");
  const optOutInText = OPT_OUT_RE.test(privacyText);
  if (optOutLink) {
    findings.push(f("us-ccpa-optout", "legal", "pass", "“Do Not Sell or Share” / “Your Privacy Choices” found", "A CCPA/CPRA opt-out link or notice was found.", "Make sure the link actually lets consumers opt out of sale/sharing, including honoring Global Privacy Control.", optOutLink.text || optOutLink.href));
  } else if (optOutInText) {
    findings.push(f("us-ccpa-optout", "legal", "warn", "Opt-out mentioned but no clear link found", "Opt-out wording appears in the page or privacy policy text, but no dedicated “Do Not Sell or Share My Personal Information” or “Your Privacy Choices” link was detected.", "Add a clear footer link labelled “Your Privacy Choices” or “Do Not Sell or Share My Personal Information”."));
  } else {
    findings.push(f("us-ccpa-optout", "legal", "fail", "No “Do Not Sell or Share” or “Your Privacy Choices” link", "No CCPA/CPRA opt-out link or notice was detected. Businesses covered by the CCPA as amended by the CPRA that sell or share personal information must provide a clear opt-out; violations can bring civil penalties per violation.", "If you sell or share personal information (including via advertising pixels), add a “Your Privacy Choices” / “Do Not Sell or Share My Personal Information” link and honor opt-out signals."));
  }

  const stateDisclosure = STATE_PRIVACY_RE.test(privacyText);
  findings.push(
    stateDisclosure
      ? f("us-ccpa-states", "legal", "pass", "US state privacy disclosures found", "The site or privacy policy references California / CCPA / CPRA or other US state privacy rights.", "Keep state-specific rights sections up to date as new state laws take effect.")
      : f("us-ccpa-states", "legal", "warn", "No California / US state privacy disclosures found", "No reference to California (CCPA/CPRA) or other US state privacy rights was found in the homepage or privacy policy. Covered businesses must describe consumers’ rights, including the right to know, delete, correct and opt out.", "Add a US state privacy rights section to your privacy policy."),
  );

  // ---------- 3. FTC refund, pricing & terms transparency ----------
  const policyCheck = (id: string, label: string, link: Anchor | null, why: string, fixText: string) => {
    const p = pageFor(link);
    if (link?.modal) {
      findings.push(f(id, "legal", "pass", label + " available", "A " + label.toLowerCase() + " link was found; it opens the policy in an on-page dialog.", "Keep the " + label.toLowerCase() + " easy to find before checkout.", link.text));
      return;
    }
    if (!link) {
      findings.push(f(id, "legal", "warn", "No " + label + " link found", "No link to a " + label.toLowerCase() + " was found on the homepage. " + why, fixText));
    } else if (link.href && !ok(p)) {
      findings.push(f(id, "legal", "fail", label + " link is broken", "A " + label.toLowerCase() + " link was found but it responded with " + (p?.status ? "HTTP " + p.status : "no response") + ".", "Fix the " + label.toLowerCase() + " link so it returns HTTP 200.", link.href));
    } else {
      findings.push(f(id, "legal", "pass", label + " reachable", "A " + label.toLowerCase() + " link was found and loads successfully.", "Keep the " + label.toLowerCase() + " easy to find before checkout.", link.href || link.text));
    }
  };

  policyCheck("us-ftc-terms", "Terms of Service", termsLink, "Clear terms help show that pricing, subscription and dispute terms were disclosed to customers.", "Publish Terms of Service / Terms of Sale and link them in the footer.");
  policyCheck("us-ftc-refund", "Return / Refund Policy", refundLink, "The FTC expects refund and return terms to be clear and not misleading; hidden refund limits are a common source of consumer complaints and chargebacks.", "Publish a clear return and refund policy and link it before purchase.");
  policyCheck("us-ftc-shipping", "Shipping Policy", shippingLink, "The FTC Mail, Internet, or Telephone Order Merchandise Rule requires sellers to ship within the stated time (or 30 days) and to notify buyers of delays; a shipping policy sets those expectations.", "Publish a shipping policy with delivery times and link it in the footer.");
  policyCheck("us-ftc-contact", "Contact page", contactLink, "Customers and regulators expect a working way to reach the business about orders, refunds and privacy requests.", "Add a contact page with email, phone or a form.");

  const prices = (text.match(/\$\s?\d[\d,]*(\.\d{2})?/g) || []).length;
  const feeWords = /shipping (and|&) (handling|taxes)|plus tax|taxes (and|&) fees|excluding (tax|shipping)|calculated at checkout|free shipping/i.test(text);
  findings.push(
    prices === 0
      ? f("us-ftc-pricing", "legal", "info", "No prices on the scanned page", "No dollar prices were detected on the scanned page, so price transparency could not be evaluated here.", "Scan a product or pricing page to review price disclosures.")
      : f("us-ftc-pricing", "legal", "info", "Prices displayed", prices + " dollar price" + (prices === 1 ? "" : "s") + " found" + (feeWords ? ", with shipping/tax information nearby" : "") + ". FTC enforcement against hidden or misleading fees expects the total price, including mandatory fees, to be disclosed clearly before purchase.", "Show mandatory fees and the total price clearly before checkout.", prices + " prices"),
  );

  // ---------- 4. Cookie notice, DMCA & security hygiene ----------
  const https = base.startsWith("https://");
  findings.push(
    https
      ? f("us-sec-https", "layout", "pass", "HTTPS / SSL enabled", "The page was loaded over HTTPS.", "Keep the certificate valid and redirect HTTP to HTTPS.", base)
      : f("us-sec-https", "layout", "fail", "No HTTPS", "The page is served without HTTPS. Browsers mark it “Not secure”, and unencrypted checkout or login forms put customer data at risk.", "Install a TLS certificate and redirect all traffic to HTTPS.", base),
  );

  const consentTech = /cookiebot|onetrust|optanon|trustarc|cookieyes|osano|iubenda|termly|usercentrics|quantcast|didomi|ketch|securiti|transcend|cookie consent|consent-banner|cookie-banner|cookiebanner|cky-|cmplz/i.test(html);
  const cookieText = /we use cookies|this (site|website) uses cookies|cookie (policy|settings|preferences|notice)|manage cookies|accept (all )?cookies/i.test(lower) || links.some((a) => /cookie/.test(a.hay));
  findings.push(
    consentTech || cookieText
      ? f("us-cookie-notice", "layout", "pass", "Cookie notice / consent indicator found", "A cookie banner, consent tool or cookie notice link was detected.", "Keep the notice accurate and offer opt-out choices where state laws require them.")
      : f("us-cookie-notice", "layout", "warn", "No cookie notice detected", "No cookie banner, consent manager or cookie notice link was detected in the homepage HTML. Several US state privacy laws treat targeted-advertising cookies as “sharing” or “sale”, and a notice helps meet disclosure expectations.", "Add a cookie notice or consent manager and link your cookie policy."),
  );

  const dmcaText = /dmca|copyright|©|\(c\)\s?\d{4}|all rights reserved/i.test(text) || Boolean(dmcaLink);
  const dmcaAgent = /dmca/i.test(text) || Boolean(dmcaLink && /dmca/.test(dmcaLink.hay));
  findings.push(
    dmcaAgent
      ? f("us-dmca", "layout", "pass", "DMCA notice found", "A DMCA notice or link was found.", "Keep the designated DMCA agent contact current (and registered with the US Copyright Office if you rely on safe harbor).", dmcaLink?.href)
      : dmcaText
        ? f("us-dmca", "layout", "warn", "Copyright notice found, no DMCA notice", "A copyright notice was found, but no DMCA notice or designated-agent information. Sites hosting user content rely on DMCA safe harbor, which requires a designated agent.", "If users can upload content, publish a DMCA policy with your designated agent.")
        : f("us-dmca", "layout", "warn", "No copyright or DMCA notice found", "No copyright notice (©) or DMCA notice was found on the homepage.", "Add a copyright notice to the footer and a DMCA policy if users can upload content."),
  );

  const blockedStatus = (st: number) => st === 403 || st === 429 || st === 999;
  const broken = [...fetched.entries()].filter(([, p]) => !(p.status >= 200 && p.status < 400) && !blockedStatus(p.status));
  const blocked = [...fetched.entries()].filter(([, p]) => blockedStatus(p.status));
  findings.push(
    fetched.size === 0
      ? f("us-broken-compliance", "links", "info", "No compliance links to verify", "No compliance policy links were found to check for broken responses.", "Add and link the required policy pages.")
      : broken.length === 0
        ? f("us-broken-compliance", "links", "pass", "Compliance links load correctly", fetched.size + " compliance page" + (fetched.size === 1 ? "" : "s") + " checked; all returned a successful response.", "Recheck after site redesigns or platform migrations.", fetched.size + " checked")
        : blocked.length > 0 && broken.length === blocked.length
        ? f("us-broken-compliance", "links", "warn", "Compliance links blocked automated checks", blocked.length + " of " + fetched.size + " compliance links answered with a bot-protection status (403/429), so they could not be verified automatically.", "Open the links in a browser to confirm they work.", blocked.map(([href, p]) => p.status + " " + href).join(", "))
        : f("us-broken-compliance", "links", "fail", "Broken compliance links", broken.length + " of " + fetched.size + " compliance links did not return a successful response.", "Fix or redirect the broken policy links.", broken.map(([href, p]) => (p.status || "ERR") + " " + href).join(", ")),
  );

  return { findings, pagesScanned };
}
