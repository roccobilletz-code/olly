"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ResultsView } from "@/components/ResultsView";
import { useLang } from "@/components/LanguageProvider";
import type { ScanResult } from "@/lib/types";

export default function ScanPage() {
  const { id } = useParams<{ id: string }>();
  const { t, rp } = useLang();
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/scans/${id}`)
      .then(async (response) => {
        const data = (await response.json()) as { result?: ScanResult; error?: string };
        if (!response.ok || !data.result) {
          setError(data.error || t.failed);
          return;
        }
        setResult(data.result);
      })
      .catch(() => setError(t.failed));
  }, [id, t.failed]);

  if (error) return <p>{error}</p>;
  if (!result) return <p>…</p>;
  return (
    <div className="stack">
      <p>
        <Link href={rp("/")}>{t.back}</Link>
        {" · "}
        <Link href={rp("/dashboard")}>{t.openDash}</Link>
      </p>
      <ResultsView result={result} />
    </div>
  );
}
