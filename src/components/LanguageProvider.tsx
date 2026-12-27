"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { copy, type Copy } from "@/lib/copy";
import { REGION_COOKIE, regionFromPath, switchRegionPath, withRegion, type Region } from "@/lib/region";
import { usCopy } from "@/lib/us-copy";
import type { Lang } from "@/lib/types";

type Ctx = {
  lang: Lang;
  t: Copy;
  setLang: (lang: Lang) => void;
  region: Region;
  setRegion: (region: Region) => void;
  /** Prefix an internal path with /us when in US mode. */
  rp: (path: string) => string;
};

const LanguageContext = createContext<Ctx | null>(null);

function rememberRegion(region: Region) {
  try {
    document.cookie = REGION_COOKIE + "=" + region + "; path=/; max-age=31536000; samesite=lax";
    window.localStorage.setItem(REGION_COOKIE, region);
  } catch {
    /* ignore */
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [storedLang, setLangState] = useState<Lang>("de");
  const pathname = usePathname();
  const router = useRouter();
  const region = regionFromPath(pathname);
  const lang: Lang = region === "us" ? "en" : storedLang;

  useEffect(() => {
    const stored = window.localStorage.getItem("olly_lang") || window.localStorage.getItem("sp_lang");
    if (stored === "en" || stored === "de") setLangState(stored);
  }, []);

  useEffect(() => {
    rememberRegion(region);
  }, [region]);

  const t: Copy = region === "us" ? usCopy : copy[lang];

  useEffect(() => {
    const expected = t.pageTitle;
    const applyTitle = () => {
      document.documentElement.lang = lang;
      if (document.title !== expected) document.title = expected;
    };
    applyTitle();
    if (region === "de") window.localStorage.setItem("olly_lang", lang);
    const observer = new MutationObserver(applyTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [lang, pathname, region, t.pageTitle]);

  const setRegion = useCallback(
    (next: Region) => {
      rememberRegion(next);
      const search = typeof window !== "undefined" ? window.location.search : "";
      const hash = typeof window !== "undefined" ? window.location.hash : "";
      router.push(switchRegionPath(pathname || "/", next) + search + hash);
    },
    [pathname, router],
  );

  const value = useMemo<Ctx>(
    () => ({
      lang,
      t,
      setLang: setLangState,
      region,
      setRegion,
      rp: (path: string) => withRegion(path, region),
    }),
    [lang, t, region, setRegion],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("LanguageProvider missing");
  return ctx;
}
