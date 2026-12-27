"use client";

import Link from "next/link";
import { FaqList } from "@/components/FaqList";
import { HomeScanner } from "@/components/HomeScanner";
import { WaitlistForm } from "@/components/WaitlistForm";
import { useLang } from "@/components/LanguageProvider";

export default function HomePage() {
  const { t, rp } = useLang();
  const checks = [
    t.checkWiderruf,
    t.checkCookies,
    t.checkLegal,
    t.checkA11y,
    t.checkLinks,
    t.checkSsl,
    t.checkLayout,
    t.checkProof,
  ];
  const plans = [
    { name: t.solo, price: t.soloPrice, text: t.soloText },
    { name: t.agency, price: t.agencyPrice, text: t.agencyText },
    { name: t.pro, price: t.proPrice, text: t.proText },
  ];

  return (
    <div className="home">
      <section className="hero-band">
        <HomeScanner />
        <p className="built-for">{t.builtFor}</p>
      </section>

      <section className="section split-head">
        <div>
          <p className="section-label">{t.timelineEyebrow}</p>
          <h2>{t.timelineTitle}</h2>
        </div>
        <p className="section-lead">{t.timelineLead}</p>
        <div className="timeline-showcase">
          <article className="card timeline-card">
            <p className="preview-label">{t.timelineLabel}</p>
            <ol className="alert-stack">
              <li>
                <span className="alert-mark">09:41</span>
                <div>
                  <strong>{t.timeline1}</strong>
                  <small>{t.previewSite}</small>
                </div>
              </li>
              <li>
                <span className="alert-mark">09:42</span>
                <div>
                  <strong>{t.timeline2}</strong>
                  <small>inbox</small>
                </div>
              </li>
              <li>
                <span className="alert-mark ok">09:58</span>
                <div>
                  <strong>{t.timeline3}</strong>
                  <small>PDF</small>
                </div>
              </li>
            </ol>
          </article>
          <article className="card quiet-card">
            <p className="section-label">{t.tagline}</p>
            <h3>{t.featAlertTitle}</h3>
            <p>{t.featAlertText}</p>
            <div className="route-pills">
              <span>Email</span>
              <span>Slack</span>
              <span>Webhook</span>
            </div>
          </article>
        </div>
      </section>

      <section className="section split-head">
        <div>
          <p className="section-label">{t.builtTitle}</p>
          <h2>{t.builtLead.split(".")[0]}.</h2>
        </div>
        <p className="section-lead">{t.builtLead}</p>
        <div className="feature-grid">
          <article className="card feature-card">
            <p className="card-kicker">01</p>
            <h3>{t.featDashTitle}</h3>
            <p>{t.featDashText}</p>
            <table className="mini-table">
              <thead>
                <tr>
                  <th>{t.siteCol}</th>
                  <th>{t.scoreCol}</th>
                  <th>{t.issues}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>nordlicht.example</td>
                  <td>91</td>
                  <td>0</td>
                </tr>
                <tr>
                  <td>atelier.example</td>
                  <td>74</td>
                  <td>3</td>
                </tr>
                <tr>
                  <td>hafen.example</td>
                  <td>88</td>
                  <td>1</td>
                </tr>
              </tbody>
            </table>
            <Link href={rp("/dashboard")}>{t.featDashCta} →</Link>
          </article>
          <article className="card feature-card">
            <p className="card-kicker">02</p>
            <h3>{t.featAlertTitle}</h3>
            <p>{t.featAlertText}</p>
            <div className="route-list">
              <span>Slack</span>
              <span>Email</span>
              <span>Webhook</span>
            </div>
          </article>
          <article className="card feature-card">
            <p className="card-kicker">03</p>
            <h3>{t.featStatusTitle}</h3>
            <p>{t.featStatusText}</p>
            <div className="status-preview">
              <span className="status-pill pass">{t.protected}</span>
              <strong>mein-shop.de</strong>
              <small>12:01</small>
            </div>
          </article>
          <article className="card feature-card">
            <p className="card-kicker">04</p>
            <h3>{t.featProofTitle}</h3>
            <p>{t.featProofText}</p>
            <div className="proof-preview">
              <strong>{t.reportTitle}</strong>
              <span>94 / 100 · {t.protected}</span>
            </div>
            <Link href={rp("/reports")}>{t.navReport} →</Link>
          </article>
        </div>
      </section>

      <section className="section checks-split">
        <div>
          <p className="section-label">{t.checksEyebrow}</p>
          <h2>{t.checksTitle}</h2>
          <p className="section-lead">{t.checksLead}</p>
        </div>
        <article className="card check-board">
          <div className="check-board-head">
            <span>{t.modulesTitle}</span>
            <span>{t.planIncludes}</span>
          </div>
          <div className="check-board-grid">
            {checks.map((check) => (
              <span key={check}>✓ {check}</span>
            ))}
          </div>
        </article>
      </section>

      <section className="section" id="pricing">
        <p className="section-label">{t.pricingEyebrow}</p>
        <h2>{t.pricingTitle}</h2>
        <p className="section-lead">{t.pricingLead}</p>
        <div className="price-grid three">
          {plans.map((plan) => (
            <article key={plan.name} className="card">
              <h3>{plan.name}</h3>
              <p className="price">{plan.price}</p>
              <p>{plan.text}</p>
              <p className="muted">{t.planIncludes}</p>
            </article>
          ))}
        </div>
        <WaitlistForm />
      </section>

      <section className="section">
        <h2>{t.faqTitle}</h2>
        <p className="section-lead">{t.faqLead}</p>
        <FaqList />
      </section>
    </div>
  );
}
