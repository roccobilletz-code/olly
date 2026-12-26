"use client";

import { useState } from "react";
import { useLang } from "./LanguageProvider";

export function WaitlistForm({ defaultPlan = "agency" }: { defaultPlan?: string }) {
  const { t } = useLang();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/waitlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        name: form.get("name"),
        company: form.get("company"),
        plan: form.get("plan"),
        message: form.get("message"),
      }),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error || t.failed);
      return;
    }
    setSent(true);
  }

  if (sent) return <p className="success">{t.sent}</p>;

  return (
    <form className="waitlist card" onSubmit={onSubmit}>
      <h2>{t.waitlistTitle}</h2>
      <p className="muted">{t.waitlistLead}</p>
      <label>
        {t.email}
        <input name="email" type="email" required />
      </label>
      <label>
        {t.name}
        <input name="name" type="text" />
      </label>
      <label>
        {t.company}
        <input name="company" type="text" />
      </label>
      <label>
        {t.plan}
        <select name="plan" defaultValue={defaultPlan}>
          <option value="solo">{t.solo}</option>
          <option value="agency">{t.agency}</option>
          <option value="pro">{t.pro}</option>
        </select>
      </label>
      <label>
        {t.message}
        <textarea name="message" rows={3} />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      <button type="submit">{t.send}</button>
    </form>
  );
}
