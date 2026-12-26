"use client";

import { useEffect, useState } from "react";
import { DashboardClient } from "@/components/DashboardClient";
import type { AlertRow, ScanRow, SiteRow } from "@/lib/types";

type SiteView = SiteRow & { latest: ScanRow | null; history: ScanRow[] };

export default function DashboardPage() {
  const [sites, setSites] = useState<SiteView[] | null>(null);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);

  async function load() {
    const response = await fetch("/api/dashboard");
    const data = (await response.json()) as { sites: SiteView[]; alerts: AlertRow[] };
    setSites(data.sites);
    setAlerts(data.alerts);
  }

  useEffect(() => {
    void load();
  }, []);

  if (!sites) return <p>…</p>;
  return <DashboardClient sites={sites} alerts={alerts} onReload={load} />;
}
