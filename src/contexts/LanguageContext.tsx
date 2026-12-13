import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { translateKey, translateSkill, type Language } from "@/lib/i18n";

export type { Language };

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  tSkill: (skill: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

function readInitialLanguage(): Language {
  if (typeof window === "undefined") return "en";
  const stored = window.localStorage.getItem("app_language");
  if (stored === "en" || stored === "hi" || stored === "te") return stored;
  return "en";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readInitialLanguage);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("app_language", lang);
    }
  }, []);

  const t = useCallback(
    (key: string): string => translateKey(key, language),
    [language]
  );

  const tSkill = useCallback(
    (skill: string): string => translateSkill(skill, language),
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, tSkill }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}
