"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { localizePath, type Locale } from "@/lib/i18n";

const TOPICS = [
  {
    id: "routines",
    titleEs: "Antes de dormir",
    titleEn: "Before sleep",
    subEs: "Cómo cerrar el día con calma",
    subEn: "How to close the day in calm",
  },
  {
    id: "hormones",
    titleEs: "Hormonas y descanso",
    titleEn: "Hormones & rest",
    subEs: "Perimenopausia, ciclos, cambios",
    subEn: "Perimenopause, cycles, transitions",
  },
  {
    id: "mind",
    titleEs: "Mente tranquila",
    titleEn: "Quiet mind",
    subEs: "Cuando la cabeza no se apaga",
    subEn: "When thoughts won't slow down",
  },
  {
    id: "movement",
    titleEs: "Movimiento",
    titleEn: "Movement",
    subEs: "Respirar, estirar, soltar",
    subEn: "Breathe, stretch, release",
  },
  {
    id: "nutrition",
    titleEs: "Alimentación",
    titleEn: "Nutrition",
    subEs: "Lo que comes y cómo duermes",
    subEn: "What you eat and how you sleep",
  },
  {
    id: "podcast",
    titleEs: "El podcast",
    titleEn: "The podcast",
    subEs: "Episodios nuevos primero",
    subEn: "New episodes first",
  },
];

export function BienvenidaClient({
  initialDisplayName = "",
  initialLocale = "es",
  initialMarketingOptIn = false,
  locale = "es",
}: {
  initialDisplayName?: string;
  initialLocale?: "es" | "en";
  initialMarketingOptIn?: boolean;
  locale?: Locale;
}) {
  const isEn = locale === "en";
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(["routines", "mind"]);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [weeklyEmail, setWeeklyEmail] = useState(initialMarketingOptIn);
  const [language, setLanguage] = useState<"es" | "en">(initialLocale);
  const [saving, setSaving] = useState(false);

  function toggleTopic(id: string) {
    setSelectedTopics((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function saveLocalPrefs() {
    try {
      localStorage.setItem(
        "galene_onboarding_prefs",
        JSON.stringify({ topics: selectedTopics, language })
      );
    } catch {
      // ignore storage errors
    }
  }

  async function saveProfile(completeOnboarding: boolean) {
    saveLocalPrefs();
    setSaving(true);
    try {
      await fetch("/api/profile/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim().slice(0, 40) || null,
          locale: language,
          marketing_opt_in: weeklyEmail,
          complete_onboarding: completeOnboarding,
        }),
      });
    } catch {
      // non-blocking for onboarding navigation
    } finally {
      setSaving(false);
    }
  }

  async function handleStep2Continue() {
    await saveProfile(false);
    setStep(3);
  }

  async function handleFinish() {
    await saveProfile(true);
    router.push(localizePath("/inicio", locale));
    router.refresh();
  }

  return (
    <main className="ma-wrap max-w-[820px] pb-20 pt-12">
      <div className="ma-stepdots" aria-hidden="true">
        <i className={step >= 1 ? "on" : ""} />
        <i className={step >= 2 ? "on" : ""} />
        <i className={step >= 3 ? "on" : ""} />
      </div>

      {step === 1 && (
        <div>
          <p className="ma-cap mt-6 text-[#5A6B7E]">
            {isEn ? "Step 1 of 3" : "Paso 1 de 3"}
          </p>
          <h2 className="ma-serif mt-2 text-[38px] leading-[1.1]">
            {isEn
              ? "What would you like to find here?"
              : "¿Qué te gustaría encontrar aquí?"}
          </h2>
          <p className="mt-2.5 text-[#5A6B7E]">
            {isEn
              ? "Pick the topics that interest you. This helps us organize your home. It is not a diagnosis and we never ask about your health."
              : "Elige los temas que te interesan. Así ordenamos tu inicio. No es un diagnóstico y no te preguntamos por tu salud."}
          </p>

          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            {TOPICS.map((t) => {
              const on = selectedTopics.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTopic(t.id)}
                  className={`ma-check ${on ? "on" : ""}`}
                >
                  <span
                    className={`mt-1 h-[18px] w-[18px] shrink-0 rounded-[5px] border ${
                      on ? "border-[#B8893E] bg-[#B8893E]" : "border-[#5A6B7E]"
                    }`}
                  />
                  <span>
                    <strong className="font-medium">
                      {isEn ? t.titleEn : t.titleEs}
                    </strong>
                    <br />
                    <span className="ma-meta">{isEn ? t.subEn : t.subEs}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 flex items-center justify-end gap-5">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="text-sm text-[#5A6B7E] underline underline-offset-4"
            >
              {isEn ? "Skip for now" : "Saltar por ahora"}
            </button>
            <button
              type="button"
              onClick={() => {
                saveLocalPrefs();
                setStep(2);
              }}
              className="ma-btn-day"
            >
              {isEn ? "Continue" : "Continuar"}
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <p className="ma-cap mt-6 text-[#5A6B7E]">
            {isEn ? "Step 2 of 3" : "Paso 2 de 3"}
          </p>
          <h2 className="ma-serif mt-2 text-[38px] leading-[1.1]">
            {isEn
              ? "Your name, weekly email, and language"
              : "Tu nombre, correo semanal e idioma"}
          </h2>
          <p className="mt-2.5 text-[#5A6B7E]">
            {isEn
              ? "Everything is optional and you can change it later in My account."
              : "Todo es opcional y puedes cambiarlo después en Mi cuenta."}
          </p>

          <div className="mt-7 space-y-4">
            <div className="ma-card">
              <label
                htmlFor="bienvenida-name"
                className="block font-medium text-[#1F2340]"
              >
                {isEn ? "What should we call you?" : "¿Cómo te llamamos?"}
              </label>
              <p className="ma-meta mt-1">
                {isEn
                  ? "Optional. If you comment in the community, we only show your first name."
                  : "Opcional. Si comentas en la comunidad, solo mostramos tu primer nombre."}
              </p>
              <input
                id="bienvenida-name"
                type="text"
                maxLength={40}
                autoComplete="given-name"
                placeholder={isEn ? "Your name" : "Tu nombre"}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-3 w-full max-w-sm rounded-xl border border-[#D9D2C5] bg-white px-3.5 py-2.5 text-sm text-[#1F2340] outline-none focus:border-[#B8893E]"
              />
            </div>

            <button
              type="button"
              onClick={() => setWeeklyEmail(!weeklyEmail)}
              className={`ma-check w-full ${weeklyEmail ? "on" : ""}`}
            >
              <span
                className={`mt-1 h-[18px] w-[18px] shrink-0 rounded-[5px] border ${
                  weeklyEmail ? "border-[#B8893E] bg-[#B8893E]" : "border-[#5A6B7E]"
                }`}
              />
              <span>
                <strong className="font-medium">
                  {isEn ? "Receive the weekly digest" : "Recibir el resumen semanal"}
                </strong>
                <br />
                <span className="ma-meta">
                  {isEn
                    ? "One email a week when something new comes out."
                    : "Un solo correo a la semana cuando salga algo nuevo."}
                </span>
              </span>
            </button>

            <div className="ma-card flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="m-0 font-medium text-[#1F2340]">
                  {isEn ? "Preferred language" : "Idioma preferido"}
                </p>
                <p className="ma-meta m-0">
                  {isEn
                    ? "For titles and subtitles whenever available."
                    : "Para títulos y subtítulos cuando estén disponibles."}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLanguage("es")}
                  className={`ma-pill ${language === "es" ? "on" : ""}`}
                >
                  Español
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`ma-pill ${language === "en" ? "on" : ""}`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-sm text-[#5A6B7E] underline underline-offset-4"
            >
              {isEn ? "Back" : "Atrás"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleStep2Continue()}
              className="ma-btn-day"
            >
              {saving
                ? isEn
                  ? "Saving…"
                  : "Guardando…"
                : isEn
                  ? "Continue"
                  : "Continuar"}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div>
          <p className="ma-cap mt-6 text-[#5A6B7E]">
            {isEn ? "Step 3 of 3" : "Paso 3 de 3"}
          </p>
          <h2 className="ma-serif mt-2 text-[38px] leading-[1.1]">
            {isEn
              ? "The 4am Journal lives in the app"
              : "El Diario de las 4am vive en la app"}
          </h2>
          <p className="mt-2.5 text-[#5A6B7E]">
            {isEn
              ? "Your private late-night notes stay encrypted on your phone and never leave your device."
              : "Tus notas privadas de madrugada se guardan solo en tu teléfono y nunca salen de allí."}
          </p>

          <div className="ma-card-night mt-7 space-y-4">
            <p className="ma-cap m-0 text-[#C9CFD6]">
              {isEn ? "Mobile app · Coming soon" : "App móvil · Próximamente"}
            </p>
            <p className="text-sm text-[#C9CFD6]">
              {isEn
                ? "When the app launches on iOS and Android, sign in with the same email as your free account."
                : "Cuando la app esté disponible en iOS y Android, iniciarás sesión con el mismo correo de tu cuenta gratuita."}
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="text-sm text-[#5A6B7E] underline underline-offset-4"
            >
              {isEn ? "Back" : "Atrás"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinish()}
              className="ma-btn-day"
            >
              {saving
                ? isEn
                  ? "Entering…"
                  : "Entrando…"
                : isEn
                  ? "Go to my home"
                  : "Entrar a mi inicio"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
