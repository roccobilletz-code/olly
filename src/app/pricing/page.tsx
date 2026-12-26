"use client";

import { WaitlistForm } from "@/components/WaitlistForm";
import { useLang } from "@/components/LanguageProvider";

export default function PricingPage() {
  const { t } = useLang();
  const plans = [
    { name: t.solo, price: t.soloPrice, text: t.soloText },
    { name: t.agency, price: t.agencyPrice, text: t.agencyText },
    { name: t.pro, price: t.proPrice, text: t.proText },
  ];
  return (
    <div className="stack">
      <p className="eyebrow">{t.pricingEyebrow}</p>
      <h1>{t.pricingTitle}</h1>
      <p className="section-lead">{t.pricingLead}</p>
      <div className="price-grid three">
        {plans.map((plan) => (
          <article key={plan.name} className="card">
            <h2>{plan.name}</h2>
            <p className="price">{plan.price}</p>
            <p>{plan.text}</p>
            <p className="muted">{t.planIncludes}</p>
            <p className="muted">{t.paymentSoon}</p>
          </article>
        ))}
      </div>
      <WaitlistForm />
    </div>
  );
}
