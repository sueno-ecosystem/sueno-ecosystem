import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import type { TriggerTagSlug } from "@galene/shared";

export type Locale = "es" | "en";

const LOCALE_STORAGE_KEY = "galene_mobile_locale_v1";

export const TRIGGER_TAG_LABELS: Record<TriggerTagSlug, { es: string; en: string }> = {
  racing_thoughts: { es: "Mente acelerada", en: "Racing thoughts" },
  work_worry: { es: "Preocupación por trabajo", en: "Worried about work" },
  too_hot: { es: "Calor en la noche", en: "Too hot" },
  noise: { es: "Ruido", en: "Noise" },
  light: { es: "Luz en el cuarto", en: "Light in the room" },
  late_caffeine: { es: "Cafeína tarde", en: "Caffeine late" },
  late_screen: { es: "Pantallas antes de dormir", en: "Screens before bed" },
  alcohol: { es: "Alcohol", en: "Alcohol" },
  uncomfortable_sleepwear: { es: "Ropa incómoda", en: "Uncomfortable sleepwear" },
  tracker_anxiety: { es: "Revisar el reloj o tracker", en: "Checking my sleep tracker" },
  med_change: { es: "Cambio de medicación", en: "Medication change" },
};

interface LocaleContextValue {
  locale: Locale;
  isEn: boolean;
  setLocale: (next: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: "es",
  isEn: false,
  setLocale: () => {},
});

function detectDeviceLocale(): Locale {
  try {
    const raw = Intl.DateTimeFormat().resolvedOptions().locale?.toLowerCase() ?? "";
    if (raw.startsWith("en")) return "en";
  } catch {
    // Fallback to Spanish if device locale is unavailable
  }
  return "es";
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => detectDeviceLocale());

  useEffect(() => {
    AsyncStorage.getItem(LOCALE_STORAGE_KEY)
      .then((saved) => {
        if (saved === "en" || saved === "es") {
          setLocaleState(saved);
        }
      })
      .catch(() => {});
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    AsyncStorage.setItem(LOCALE_STORAGE_KEY, next).catch(() => {});
  };

  return (
    <LocaleContext.Provider value={{ locale, isEn: locale === "en", setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  return useContext(LocaleContext);
}
