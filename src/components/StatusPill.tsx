"use client";

import { useLang } from "./LanguageProvider";
import type { CheckStatus } from "@/lib/types";

export function StatusPill({ status }: { status: CheckStatus }) {
  const { t } = useLang();
  const label = status === "pass" ? t.pass : status === "warn" ? t.warn : status === "fail" ? t.fail : t.info;
  return <span className={`pill pill-${status}`}>{label}</span>;
}
