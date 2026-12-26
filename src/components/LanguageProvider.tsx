"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { copy, type Copy } from "@/lib/copy";
import type { Lang } from "@/lib/types";

type Ctx = { lang: Lang; t: Copy; setLang: (lang: Lang) => void };

const LanguageContext = createContext<Ctx | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("de");
  const pathname = usePathname();

  useEffect(() => {
    const stored = window.localStorage.getItem("olly_lang") || window.localStorage.getItem("sp_lang");
    if (stored === "en" || stored === "de") setLangState(stored);
  }, []);

  useEffect(() => {
    const expected = copy[lang].pageTitle;
    const applyTitle = () => {
      document.documentElement.lang = lang;
      if (document.title !== expected) document.title = expected;
    };
    applyTitle();
    window.localStorage.setItem("olly_lang", lang);
    const observer = new MutationObserver(applyTitle);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [lang, pathname]);

  const value = useMemo<Ctx>(
    () => ({
      lang,
      t: copy[lang],
      setLang: setLangState,
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("LanguageProvider missing");
  return ctx;
}
