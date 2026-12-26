"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ReportClient } from "@/components/ReportClient";
import type { ScanRow, SiteRow } from "@/lib/types";

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const [site, setSite] = useState<SiteRow | null>(null);
  const [latest, setLatest] = useState<ScanRow | null>(null);

  useEffect(() => {
    void fetch(`/api/sites/${id}/detail`)
      .then((response) => response.json())
      .then((data: { site?: SiteRow; history?: ScanRow[] }) => {
        setSite(data.site ?? null);
        setLatest(data.history?.[0] ?? null);
      });
  }, [id]);

  if (!site) return <p>…</p>;
  return <ReportClient site={site} result={latest?.result ?? null} />;
}
