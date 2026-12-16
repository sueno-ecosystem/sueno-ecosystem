"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Mail,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Users,
} from "lucide-react";
import { ContentTabs } from "@/components/ContentTabs";
import { GaleneEmailComposer } from "@/components/email/GaleneEmailComposer";
import { emailBlocksToPlainText, type EmailBlock } from "@/lib/email-blocks";
import { buildMailtoHref, DEFAULT_EMAIL_TEMPLATES } from "@/lib/mailto";
import { formatDateTime } from "@/lib/format";
import type { NewsletterHistoryEntry } from "@/app/api/newsletter/route";

type AudienceKey = "waitlist" | "buyers" | "all";

const AUDIENCE_LABEL: Record<AudienceKey, string> = {
  waitlist: "Lista de espera",
  buyers: "Compradores",
  all: "Toda la comunidad",
};

export interface RecentPostOption {
  id: string;
  title: string;
  title_es: string | null;
  slug: string;
  status: string;
}

export function NewsletterComposerClient({
  initialSubject,
  initialBlocks,
  initialAudience,
  waitlistEmails,
  buyerEmails,
  initialHistory,
  resendConfigured,
  canEdit,
  membershipEnabled,
  adminEmail,
  senderName = "Galene",
  recentPosts = [],
}: {
  initialSubject: string;
  initialBlocks: EmailBlock[];
  initialAudience: AudienceKey;
  waitlistEmails: string[];
  buyerEmails: string[];
  initialHistory: NewsletterHistoryEntry[];
  resendConfigured: boolean;
  canEdit: boolean;
  membershipEnabled: boolean;
  adminEmail: string | null;
  senderName?: string;
  recentPosts?: RecentPostOption[];
}) {
  const [audience, setAudience] = useState<AudienceKey>(initialAudience);
  const [subject, setSubject] = useState(initialSubject);
  const [blocks, setBlocks] = useState<EmailBlock[]>(initialBlocks);
  const [history, setHistory] = useState<NewsletterHistoryEntry[]>(initialHistory);
  const [busyAction, setBusyAction] = useState<"draft" | "test" | "send" | "ai" | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPostId, setAiPostId] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [confirmingSend, setConfirmingSend] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allEmails = useMemo(() => {
    const s = new Set<string>([...waitlistEmails, ...buyerEmails]);
    return Array.from(s);
  }, [waitlistEmails, buyerEmails]);

  const targetEmails = useMemo(() => {
    if (audience === "waitlist") return waitlistEmails;
    if (audience === "buyers") return buyerEmails;
    return allEmails;
  }, [audience, waitlistEmails, buyerEmails, allEmails]);

  const mailtoHref = useMemo(() => {
    return buildMailtoHref({
      bcc: targetEmails.slice(0, 50),
      subject,
      body: emailBlocksToPlainText(blocks),
    });
  }, [targetEmails, subject, blocks]);

  async function runAction(action: "save_draft" | "send_test" | "send") {
    if (!canEdit) return;
    setBusyAction(action === "save_draft" ? "draft" : action === "send_test" ? "test" : "send");
    setToast(null);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, audience, subject, blocks }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        saved?: boolean;
        skipped?: boolean;
        sentCount?: number;
        to?: string;
        history?: NewsletterHistoryEntry[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "No se pudo completar la acción.");
      }

      if (action === "save_draft") {
        setToast("Borrador guardado.");
      } else if (data.skipped) {
        setToast(
          "Resend aún no está activado en variables de entorno. Usa «Abrir en mi correo» para enviarlo ahora."
        );
      } else if (action === "send_test") {
        setToast(`Prueba enviada a ${data.to ?? adminEmail ?? "tu correo"}.`);
      } else {
        setConfirmingSend(false);
        if (data.history) setHistory(data.history);
        setToast(
          `Newsletter enviado a ${data.sentCount ?? targetEmails.length} personas (${AUDIENCE_LABEL[audience]}).`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo completar la acción.");
    } finally {
      setBusyAction(null);
    }
  }

  function loadEdition(entry: NewsletterHistoryEntry) {
    setSubject(entry.subject);
    setBlocks(entry.blocks);
    setAudience(entry.audience);
    setToast("Edición cargada en el editor para reutilizar.");
  }

  function resetToDefault() {
    setSubject(DEFAULT_EMAIL_TEMPLATES.waitlist.subject);
    setBlocks([...DEFAULT_EMAIL_TEMPLATES.waitlist.blocks]);
  }

  async function generateWithAi() {
    if (!canEdit || (!aiPrompt.trim() && !aiPostId)) return;
    setBusyAction("ai");
    setToast(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(aiPostId ? { postId: aiPostId } : {}),
          ...(aiPrompt.trim() ? { prompt: aiPrompt.trim() } : {}),
        }),
      });
      const json = (await res.json()) as {
        data?: { subject: string; blocks: EmailBlock[] };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error ?? "No se pudo generar el borrador con IA.");
        return;
      }
      setSubject(json.data.subject);
      setBlocks(json.data.blocks);
      setAiOpen(false);
      setToast("Borrador generado con IA en la voz de Galene.");
    } catch {
      setErrorMsg("No se pudo conectar con el asistente IA.");
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <ContentTabs active="newsletter" membershipEnabled={membershipEnabled} />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A6528]">
            Diario de las 4am · Newsletter
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-medium tracking-tight text-fg">
            Escribir a tu comunidad
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Compón cartas, novedades o lanzamientos con el estilo de Galene y envíalos a tu lista
            de espera o compradores.{" "}
            <Link href="/people" className="font-medium text-[#8A6528] hover:underline">
              Ver lista en Personas →
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setAiOpen((v) => !v)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                  aiOpen
                    ? "border-accent bg-accent/15 text-fg"
                    : "border-border bg-bg-subtle text-fg hover:border-accent"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#8A6528]" />
                <span>Borrador con IA</span>
              </button>

              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void runAction("save_draft")}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5 text-[#8A6528]" />
                <span>{busyAction === "draft" ? "Guardando…" : "Guardar borrador"}</span>
              </button>

              {resendConfigured ? (
                <>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => void runAction("send_test")}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border bg-bg px-3 text-xs font-medium text-fg hover:border-accent disabled:opacity-50"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#8A6528]" />
                    <span>{busyAction === "test" ? "Enviando prueba…" : "Enviar prueba"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null || targetEmails.length === 0}
                    onClick={() => setConfirmingSend(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] transition hover:bg-[#23284A] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5 text-[#E9CD92]" />
                    <span>Enviar ({targetEmails.length})</span>
                  </button>
                </>
              ) : (
                <a
                  href={mailtoHref}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] transition hover:bg-[#23284A]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#E9CD92]" />
                  <span>Abrir en mi correo ({Math.min(targetEmails.length, 50)})</span>
                </a>
              )}
            </>
          )}
        </div>
      </div>

      {/* Confirm Send Banner */}
      {confirmingSend && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8C5A0] bg-[#F4EFE6] p-4 text-[#1F2340]">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold">
              ¿Enviar este newsletter a {targetEmails.length} personas?
            </p>
            <p className="text-xs text-[#5A6B7E]">
              Audiencia: <strong>{AUDIENCE_LABEL[audience]}</strong> · Asunto:{" "}
              <strong>{subject}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmingSend(false)}
              className="h-9 rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs font-medium text-[#1F2340]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={busyAction === "send"}
              onClick={() => void runAction("send")}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5 text-[#E9CD92]" />
              <span>{busyAction === "send" ? "Enviando…" : "Sí, enviar ahora"}</span>
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {aiOpen && canEdit && (
        <div className="space-y-3 rounded-2xl border border-[#D8C5A0] bg-[#FBF8F3] p-4 text-[#1F2340]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#8A6528]" />
            <p className="text-xs font-semibold">Redactar newsletter con IA (Gemini)</p>
          </div>
          <div className="grid gap-3 md:grid-cols-[260px_1fr_auto]">
            <select
              value={aiPostId}
              onChange={(e) => setAiPostId(e.target.value)}
              aria-label="Basar en publicación"
              className="h-10 rounded-xl border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340]"
            >
              <option value="">Escribir desde cero…</option>
              {recentPosts.map((p) => (
                <option key={p.id} value={p.id}>
                  Anunciar: {p.title_es || p.title}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={1500}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Idea u objetivo del correo (ej. compartir nuevo episodio sobre despertar a las 4am)..."
              className="h-10 rounded-xl border border-[#DDD5C7] bg-white px-3 text-sm text-[#1F2340] placeholder:text-[#8E98A8] focus:border-[#B8893E] focus:outline-none"
            />
            <button
              type="button"
              disabled={busyAction !== null || (!aiPrompt.trim() && !aiPostId)}
              onClick={() => void generateWithAi()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#E9CD92]" />
              <span>{busyAction === "ai" ? "Redactando…" : "Generar"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Audience Selector */}
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            {
              key: "waitlist" as const,
              label: "Lista de espera",
              desc: "Personas suscritas desde la web",
              count: waitlistEmails.length,
            },
            {
              key: "buyers" as const,
              label: "Compradores",
              desc: "Clientas con pedido pagado",
              count: buyerEmails.length,
            },
            {
              key: "all" as const,
              label: "Toda la comunidad",
              desc: "Lista de espera + compradores (sin duplicados)",
              count: allEmails.length,
            },
          ] as const
        ).map((opt) => {
          const active = audience === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setAudience(opt.key)}
              className={`rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-[#B8893E] bg-[#F4EFE6] ring-1 ring-[#B8893E]/30 dark:bg-accent/10"
                  : "border-border bg-bg-subtle hover:border-accent/60"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-fg">{opt.label}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-bg px-2 py-0.5 text-[11px] font-semibold text-fg">
                  <Users className="h-3 w-3 text-[#8A6528]" />
                  {opt.count}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-fg-muted">{opt.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Composer */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs text-fg-muted">
            {resendConfigured
              ? "Envío directo vía Resend con diseño Galene."
              : "Cuando actives Resend podrás enviar con 1 clic; por ahora puedes guardar borrador o abrir en tu correo."}
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={resetToDefault}
              className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar plantilla base</span>
            </button>
          )}
        </div>

        <GaleneEmailComposer
          subject={subject}
          onSubjectChange={setSubject}
          blocks={blocks}
          onBlocksChange={setBlocks}
          canEdit={canEdit}
          senderName={senderName}
          subjectPlaceholder="Asunto de esta edición del Diario de las 4am…"
        />
      </div>

      {/* Sent History */}
      {history.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-border bg-bg-subtle p-5">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#8A6528]" />
            <h2 className="text-sm font-semibold text-fg">Envíos recientes</h2>
          </div>
          <div className="divide-y divide-border">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-fg">{entry.subject}</p>
                  <p className="text-[11px] text-fg-muted">
                    {AUDIENCE_LABEL[entry.audience]} · {entry.sentCount} envíos ·{" "}
                    {formatDateTime(entry.sentAt)}
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => loadEdition(entry)}
                    className="rounded-lg border border-border bg-bg px-3 py-1.5 text-[11px] font-medium text-fg hover:border-accent"
                  >
                    Reutilizar
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
