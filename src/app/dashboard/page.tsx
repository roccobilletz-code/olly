"use client";

import { useEffect, useState } from "react";
import { useLang } from "@/components/LanguageProvider";
import { DashboardClient } from "@/components/DashboardClient";
import type { AlertRow, ScanRow, SiteRow } from "@/lib/types";

type SiteView = SiteRow & { latest: ScanRow | null; history: ScanRow[] };

export default function DashboardPage() {
  const [sites, setSites] = useState<SiteView[] | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const { region } = useLang();

  async function load() {
    const response = await fetch(`/api/dashboard?region=${region}`);
    const data = (await response.json()) as { sites: SiteView[]; alerts: AlertRow[] };
    setSites(data.sites);
    setAlerts(data.alerts);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region]);

  if (!sites) return <p>…</p>;
  return <DashboardClient sites={sites} alerts={alerts} onReload={load} />;
}
