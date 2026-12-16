"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronUp,
  Eye,
  FileText,
  Globe,
  ImagePlus,
  Loader2,
  Mail,
  MessageSquarePlus,
  Package,
  Quote,
  Send,
  X,
} from "lucide-react";
import type { AdminRole } from "@/lib/auth";
import { publicMediaUrl } from "@/lib/format";
import {
  ALLOWED_IMAGE_TYPES,
  inferMediaContentType,
  type MediaKind,
  type PresignResponse,
} from "@/lib/media/storage";
import {
  AI_WORKFLOWS,
  recommendedWorkflowForPath,
  type AiWorkflowId,
  type AnyWorkflowDraft,
  type NewsletterDraft,
  type PostDraft,
  type ProductDraft,
  type SeoDraft,
  type TestimonialDraft,
} from "@/lib/ai/workflows";
import { FormattedChatMessage } from "@/components/ai/FormattedChatMessage";
import { AiDraftVisualPreview } from "@/components/ai/AiDraftVisualPreview";
import { GaleneRingIntro } from "@/components/GaleneRingIntro";

export const AI_CHAT_STORAGE_KEY = "galene_admin_ai_chat_v1";
const MAX_CHAT_IMAGE_BYTES = 10 * 1024 * 1024;

export interface ChatImageAttachment {
  key: string;
  publicUrl: string;
  name: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  sig?: string;
  images?: ChatImageAttachment[];
  stepLabel?: string;
  progressPercent?: number;
  quickReplies?: string[];
  readyToCreate?: boolean;
  draft?: AnyWorkflowDraft | null;
  appliedResult?: {
    label: string;
    redirectTo: string;
  } | null;
}

interface StoredChatState {
  workflow: AiWorkflowId | null;
  sessionEntityId?: string;
  messages: ChatMessage[];
}

function makeSessionEntityId(): string {
  return `ai_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

function mediaKindForWorkflow(workflow: AiWorkflowId): MediaKind {
  if (workflow === "product") return "store_product_image";
  if (workflow === "testimonial") return "testimonial_photo";
  if (workflow === "seo") return "site_og";
  return "post_cover";
}

function maxImagesForWorkflow(workflow: AiWorkflowId): number {
  if (workflow === "product") return 6;
  if (workflow === "post" || workflow === "testimonial" || workflow === "seo") return 2;
  return 3;
}

function WorkflowIcon({ id, className }: { id: AiWorkflowId; className?: string }) {
  if (id === "product") return <Package className={className} />;
  if (id === "post") return <FileText className={className} />;
  if (id === "newsletter") return <Mail className={className} />;
  if (id === "testimonial") return <Quote className={className} />;
  if (id === "seo") return <Globe className={className} />;
  return <Bot className={className} />;
}

function DraftPreviewCard({
  workflow,
  draft,
  appliedResult,
  onPreview,
}: {
  workflow: AiWorkflowId;
  draft: AnyWorkflowDraft;
  appliedResult?: { label: string; redirectTo: string } | null;
  onPreview: () => void;
}) {
  return (
    <div className="mt-2.5 space-y-2.5 rounded-xl border border-[#E9CD92]/35 bg-[#14182D] p-3 text-[#F6F1E9]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E9CD92]">
          Borrador listo (plantilla Galene)
        </span>
        <span className="rounded bg-[#262C4D] px-1.5 py-0.5 text-[10px] font-medium text-[#C9CFD6]">
          Solo borrador
        </span>
      </div>

      {workflow === "product" && (() => {
        const pd = draft as ProductDraft;
        const firstThumb = pd.images[0] ? publicMediaUrl(pd.images[0].r2_key) : null;
        return (
          <div className="space-y-1.5 text-xs">
            <div className="flex items-start gap-2.5">
              {firstThumb && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={firstThumb}
                  alt={pd.images[0]?.alt || pd.name}
                  className="h-11 w-11 shrink-0 rounded-lg border border-[#E9CD92]/25 object-cover"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-serif text-base font-medium leading-snug text-[#F6F1E9]">
                  {pd.name}
                </p>
                <p className="line-clamp-2 text-[#C9CFD6]">{pd.description}</p>
              </div>
            </div>
            <p className="text-[11px] text-[#E9CD92]/90">
              {pd.images.length > 0 ? `${pd.images.length} foto${pd.images.length > 1 ? "s" : ""} · ` : ""}
              {pd.options.length > 0 ? `${pd.options.length} opc. variantes · ` : ""}
              {pd.characteristics.length} características · SEO listo
            </p>
          </div>
        );
      })()}

      {workflow === "post" && (
        <div className="space-y-1 text-xs">
          <p className="font-serif text-base font-medium leading-snug text-[#F6F1E9]">
            {(draft as PostDraft).title_es}
          </p>
          <p className="line-clamp-2 text-[#C9CFD6]">{(draft as PostDraft).excerpt_es}</p>
          <p className="text-[11px] text-[#E9CD92]/90">
            ES + EN ({(draft as PostDraft).body_es.length} bloques) · Pilar:{" "}
            {(draft as PostDraft).pillar}
          </p>
        </div>
      )}

      {workflow === "newsletter" && (
        <div className="space-y-1 text-xs">
          <p className="font-medium text-[#F6F1E9]">
            Asunto: {(draft as NewsletterDraft).subject}
          </p>
          <p className="text-[11px] text-[#E9CD92]/90">
            {(draft as NewsletterDraft).blocks.length} bloques visuales para Resend
          </p>
        </div>
      )}

      {workflow === "testimonial" && (
        <div className="space-y-1 text-xs">
          <p className="font-medium text-[#F6F1E9]">
            {(draft as TestimonialDraft).name} · {(draft as TestimonialDraft).tone}
          </p>
          <p className="line-clamp-3 italic text-[#C9CFD6]">
            &ldquo;{(draft as TestimonialDraft).quote_es}&rdquo;
          </p>
        </div>
      )}

      {workflow === "seo" && (
        <div className="space-y-1 text-xs">
          <p className="font-medium text-[#F6F1E9]">{(draft as SeoDraft).es.home_title}</p>
          <p className="line-clamp-2 text-[#C9CFD6]">{(draft as SeoDraft).es.home_description}</p>
          <p className="text-[11px] text-[#E9CD92]/90">ES + EN incluidos</p>
        </div>
      )}

      {appliedResult ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-2 text-xs text-emerald-200">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{appliedResult.label}</span>
            </span>
            <Link
              href={appliedResult.redirectTo}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#E9CD92] underline"
            >
              <span>Abrir</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <button
            type="button"
            onClick={onPreview}
            className="inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#E9CD92]/30 bg-[#1F2442] px-3 text-[11px] font-medium text-[#F6F1E9] hover:bg-[#272D52]"
          >
            <Eye className="h-3.5 w-3.5 text-[#E9CD92]" />
            <span>Visualizar otra vez</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#E9CD92] px-3 text-xs font-semibold text-[#1F2340] transition hover:bg-[#DFC07D]"
        >
          <Eye className="h-3.5 w-3.5 text-[#1F2340]" />
          <span>Visualizar borrador antes de guardar</span>
        </button>
      )}
    </div>
  );
}

export function AdminAiSideChat({
  open,
  onClose,
  pathname,
  role,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
  role: AdminRole;
}) {
  const router = useRouter();
  const canEdit = role === "owner" || role === "editor";
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropupRef = useRef<HTMLDivElement | null>(null);

  const [workflow, setWorkflow] = useState<AiWorkflowId | null>(null);
  const [sessionEntityId, setSessionEntityId] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingImages, setPendingImages] = useState<ChatImageAttachment[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const [dropupOpen, setDropupOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [previewMsgId, setPreviewMsgId] = useState<string | null>(null);
  const [remainingDaily, setRemainingDaily] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate conversation from sessionStorage once on mount
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(AI_CHAT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredChatState;
        if (parsed && Array.isArray(parsed.messages)) {
          queueMicrotask(() => {
            setWorkflow(parsed.workflow ?? null);
            setSessionEntityId(parsed.sessionEntityId || makeSessionEntityId());
            setMessages(parsed.messages);
            setHydrated(true);
          });
          return;
        }
      }
    } catch {
      // Ignore invalid storage
    }
    queueMicrotask(() => {
      setSessionEntityId(makeSessionEntityId());
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const state: StoredChatState = { workflow, sessionEntityId, messages };
      sessionStorage.setItem(AI_CHAT_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [workflow, sessionEntityId, messages, hydrated]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, sending]);

  useEffect(() => {
    if (!dropupOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (dropupRef.current && !dropupRef.current.contains(e.target as Node)) {
        setDropupOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDropupOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dropupOpen]);

  if (!open || !canEdit) return null;

  const recommendedId = recommendedWorkflowForPath(pathname);
  const activeWorkflowDef = workflow
    ? AI_WORKFLOWS.find((w) => w.id === workflow) ?? null
    : null;

  const lastModelMsg = [...messages].reverse().find((m) => m.role === "model");
  const currentStepLabel =
    lastModelMsg?.stepLabel ?? activeWorkflowDef?.initialStepLabel ?? "";
  const currentProgress = lastModelMsg?.progressPercent ?? 10;
  const activeQuickReplies =
    lastModelMsg?.quickReplies ?? activeWorkflowDef?.quickReplies ?? [];

  function startWorkflow(id: AiWorkflowId) {
    const def = AI_WORKFLOWS.find((w) => w.id === id);
    if (!def) return;
    setWorkflow(id);
    setSessionEntityId(makeSessionEntityId());
    setPendingImages([]);
    setDropupOpen(false);
    setErrorMsg(null);
    setInput("");
    setMessages([
      {
        id: crypto.randomUUID(),
        role: "model",
        text: def.welcomeMarkdown,
        stepLabel: def.initialStepLabel,
        progressPercent: 10,
        quickReplies: def.quickReplies,
        readyToCreate: false,
        draft: null,
      },
    ]);
  }

  function startNewChat() {
    setWorkflow(null);
    setSessionEntityId(makeSessionEntityId());
    setMessages([]);
    setPendingImages([]);
    setDropupOpen(false);
    setInput("");
    setPreviewMsgId(null);
    setRemainingDaily(null);
    setErrorMsg(null);
  }

  async function uploadFiles(files: FileList | File[]) {
    if (uploadingImages) return;
    const targetWorkflow: AiWorkflowId = workflow ?? "general";
    if (!workflow) setWorkflow("general");

    const list = Array.from(files).filter((f) => f.size > 0);
    if (list.length === 0) return;

    const maxCount = maxImagesForWorkflow(targetWorkflow);
    const remainingSlots = Math.max(0, maxCount - pendingImages.length);
    if (remainingSlots === 0) {
      setErrorMsg(`Máximo ${maxCount} imagen${maxCount > 1 ? "es" : ""} por envío en este flujo.`);
      return;
    }

    const batch = list.slice(0, remainingSlots);
    const kind = mediaKindForWorkflow(targetWorkflow);
    const entityId = sessionEntityId || makeSessionEntityId();
    if (!sessionEntityId) setSessionEntityId(entityId);

    setUploadingImages(true);
    setErrorMsg(null);

    const uploaded: ChatImageAttachment[] = [];
    try {
      for (const file of batch) {
        const contentType = inferMediaContentType(file.name, file.type);
        if (contentType === "image/svg+xml" || !ALLOWED_IMAGE_TYPES.has(contentType)) {
          throw new Error(
            "Formato no compatible. Usa JPG, PNG, WebP o HEIC (no se permiten SVG)."
          );
        }
        if (file.size > MAX_CHAT_IMAGE_BYTES) {
          throw new Error("Cada foto debe pesar máximo 10 MB.");
        }

        const presignRes = await fetch("/api/media/presign", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind,
            entityId,
            contentType,
            sizeBytes: file.size,
            visibility: "free",
          }),
        });
        const presignData = (await presignRes.json()) as Partial<PresignResponse> & {
          error?: string;
        };
        if (!presignRes.ok || !presignData.uploadUrl || !presignData.key) {
          throw new Error(presignData.error ?? "No se pudo preparar la subida de la imagen.");
        }

        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": contentType },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error("Error al subir la foto a Cloudflare R2.");
        }

        const fallbackUrl = publicMediaUrl(presignData.key) ?? "";
        uploaded.push({
          key: presignData.key,
          publicUrl: presignData.publicUrl || fallbackUrl,
          name: file.name,
        });
      }

      if (uploaded.length > 0) {
        setPendingImages((prev) => [...prev, ...uploaded]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudieron subir las fotos.");
    } finally {
      setUploadingImages(false);
    }
  }

  async function sendMessage(rawText?: string) {
    if (sending || uploadingImages) return;
    const rawTrimmed = (rawText ?? input).trim();
    const attachedImages = rawText ? [] : pendingImages;
    if (!rawTrimmed && attachedImages.length === 0) return;

    const targetWorkflow: AiWorkflowId = workflow ?? "general";
    if (!workflow) setWorkflow("general");
    setDropupOpen(false);

    const text =
      rawTrimmed ||
      (attachedImages.length === 1
        ? "Adjunto esta foto para este paso."
        : `Adjunto ${attachedImages.length} fotos para este paso.`);

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text,
      ...(attachedImages.length > 0 ? { images: attachedImages } : {}),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    if (!rawText) {
      setInput("");
      setPendingImages([]);
    }
    setSending(true);
    setErrorMsg(null);

    try {
      const apiMessages = nextMessages.slice(-16).map((m) => ({
        role: m.role,
        text: m.text,
        ...(m.sig ? { sig: m.sig } : {}),
        ...(m.role === "user" && m.images && m.images.length > 0
          ? { images: m.images.map((img) => img.key) }
          : {}),
      }));
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow: targetWorkflow,
          messages: apiMessages,
          currentPath: pathname,
        }),
      });
      const json = (await res.json()) as {
        data?: {
          reply_markdown: string;
          step_label: string;
          progress_percent: number;
          quick_replies: string[];
          ready_to_create: boolean;
          draft: AnyWorkflowDraft | null;
          sig?: string;
          remaining_daily?: number;
        };
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error ?? "No se pudo obtener respuesta del asistente.");
        return;
      }

      if (typeof json.data.remaining_daily === "number") {
        setRemainingDaily(json.data.remaining_daily);
      }

      const reply: ChatMessage = {
        id: crypto.randomUUID(),
        role: "model",
        text: json.data.reply_markdown,
        sig: json.data.sig,
        stepLabel: json.data.step_label,
        progressPercent: json.data.progress_percent,
        quickReplies: json.data.quick_replies,
        readyToCreate: json.data.ready_to_create,
        draft: json.data.draft,
      };
      setMessages((prev) => [...prev, reply]);
    } catch {
      setErrorMsg("No se pudo conectar con el asistente.");
    } finally {
      setSending(false);
    }
  }

  async function applyDraft(msg: ChatMessage) {
    if (!workflow || workflow === "general" || !msg.draft || applyingId) return;
    setApplyingId(msg.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/ai/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow, draft: msg.draft }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        label?: string;
        redirectTo?: string;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.redirectTo) {
        setErrorMsg(json.error ?? "No se pudo guardar el borrador.");
        return;
      }
      const appliedResult = {
        label: json.label ?? "Borrador guardado.",
        redirectTo: json.redirectTo,
      };
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, appliedResult } : m))
      );
      setPreviewMsgId(null);
      router.push(json.redirectTo);
      router.refresh();
    } catch {
      setErrorMsg("No se pudo crear el borrador en el panel.");
    } finally {
      setApplyingId(null);
    }
  }

  const orderedWorkflows = [...AI_WORKFLOWS].sort((a, b) => {
    if (a.id === recommendedId) return -1;
    if (b.id === recommendedId) return 1;
    return 0;
  });

  const panelBody = (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#161A31] text-[#F6F1E9]">
      {/* Subtle Dawn Gold Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(233,205,146,0.14),transparent_70%)]"
      />

      {/* Galene Night Header */}
      <div className="relative border-b border-[#E9CD92]/20 bg-[#12162A]/95 px-4 py-3 text-[#F6F1E9]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1F2442] text-[#E9CD92] ring-1 ring-[#E9CD92]/40">
              <Bot className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-serif text-[18px] font-medium leading-tight tracking-wide text-[#F6F1E9]">
                Asistente Galene
              </p>
              <p className="truncate text-[10px] uppercase tracking-[0.16em] text-[#C9CFD6]">
                {activeWorkflowDef ? activeWorkflowDef.label : "La casa del descanso"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {workflow && (
              <button
                type="button"
                onClick={startNewChat}
                title="Nuevo chat"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E9CD92]/30 bg-[#1F2442] px-2.5 text-[11px] font-medium text-[#E9CD92] transition hover:bg-[#2A3054]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>Nuevo chat</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar asistente"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#C9CFD6] transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Step progress bar inside active workflow */}
      {workflow && workflow !== "general" && (
        <div className="relative border-b border-[#E9CD92]/15 bg-[#12162A]/85 px-4 py-2.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate font-medium text-[#F6F1E9]">{currentStepLabel}</span>
            <span className="shrink-0 font-medium tabular-nums text-[#E9CD92]">
              {currentProgress}%
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#262C4D]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B8893E] to-[#E9CD92] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(8, currentProgress))}%` }}
            />
          </div>
        </div>
      )}

      {/* Blue Chat Stream (always visible; opens with Ring + bubble options) */}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes("Files")) {
            e.preventDefault();
            setDraggingFiles(true);
          }
        }}
        onDragLeave={() => setDraggingFiles(false)}
        onDrop={(e) => {
          setDraggingFiles(false);
          if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
            const imgs = Array.from(e.dataTransfer.files).filter((f) =>
              f.type.startsWith("image/")
            );
            if (imgs.length > 0) {
              e.preventDefault();
              void uploadFiles(imgs);
            }
          }
        }}
        className={`relative flex-1 space-y-3.5 overflow-y-auto p-4 transition ${
          draggingFiles ? "bg-[#1F2442] ring-2 ring-inset ring-[#E9CD92]/70" : ""
        }`}
      >
        {!workflow ? (
          <div className="space-y-4 pt-1">
            <div className="flex flex-col items-center">
              <GaleneRingIntro maxWidth={154} compact />
            </div>

            {/* Opening Assistant Bubble with Little Option Pills */}
            <div className="flex flex-col items-start">
              <div className="w-full max-w-[96%] rounded-2xl rounded-tl-sm border border-[#E9CD92]/25 bg-[#1F2442] p-4 text-[#F6F1E9] shadow-sm">
                <div className="mb-1.5 flex items-center gap-1.5">
                  <Bot className="h-3.5 w-3.5 text-[#E9CD92]" />
                  <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-[#E9CD92]">
                    Galene · Borradores
                  </span>
                </div>
                <p className="font-serif text-[20px] font-medium leading-snug text-[#F6F1E9]">
                  ¿Qué creamos hoy?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#C9CFD6]">
                  Elige una opción para guiarte paso a paso o escríbeme directo. Todo se guarda en
                  borrador hasta que tú lo apruebes.
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {orderedWorkflows.map((wf) => {
                    const isRec = wf.id === recommendedId && wf.id !== "general";
                    return (
                      <button
                        key={wf.id}
                        type="button"
                        onClick={() => startWorkflow(wf.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
                          isRec
                            ? "border-[#E9CD92] bg-[#E9CD92] text-[#1F2340] hover:bg-[#DFC07D]"
                            : "border-[#E9CD92]/30 bg-[#161A31]/80 text-[#F6F1E9] hover:border-[#E9CD92] hover:bg-[#272D52]"
                        }`}
                      >
                        <WorkflowIcon id={wf.id} className="h-3 w-3 shrink-0" />
                        <span>{wf.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[92%] px-3.5 py-2.5 ${
                  m.role === "user"
                    ? "rounded-2xl rounded-tr-sm bg-[#F6F1E9] text-[#1F2340] shadow-xs"
                    : "rounded-2xl rounded-tl-sm border border-[#E9CD92]/20 bg-[#1F2442] text-[#F6F1E9]"
                }`}
              >
                {m.role === "user" ? (
                  <div className="space-y-2">
                    {m.images && m.images.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.images.map((img) => {
                          const url = img.publicUrl || publicMediaUrl(img.key);
                          return url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              key={img.key}
                              src={url}
                              alt={img.name}
                              className="h-16 w-16 rounded-lg border border-[#1F2340]/15 object-cover"
                            />
                          ) : null;
                        })}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{m.text}</p>
                  </div>
                ) : (
                  <>
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <Bot className="h-3 w-3 text-[#E9CD92]" />
                      <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-[#E9CD92]">
                        Galene
                      </span>
                    </div>
                    <FormattedChatMessage content={m.text} />
                    {m.readyToCreate && m.draft && workflow !== "general" && (
                      <DraftPreviewCard
                        workflow={workflow}
                        draft={m.draft}
                        appliedResult={m.appliedResult}
                        onPreview={() => setPreviewMsgId(m.id)}
                      />
                    )}
                  </>
                )}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#E9CD92]/20 bg-[#1F2442] px-3.5 py-2.5 text-xs text-[#C9CFD6]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/galene-ring.webp" alt="" className="h-3.5 w-auto animate-pulse" />
              <span>Pensando en el siguiente paso…</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-400/35 bg-red-500/15 px-3 py-2 text-xs text-red-200">
            {errorMsg}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Dropup Options Menu + Midnight Blue Composer */}
      <div
        ref={dropupRef}
        className="relative space-y-2 border-t border-[#E9CD92]/20 bg-[#12162A] p-3"
      >
        {/* Dropup Menu */}
        {dropupOpen && (
          <div className="absolute bottom-full left-3 right-3 z-30 mb-2 max-h-[58vh] overflow-y-auto rounded-2xl border border-[#E9CD92]/35 bg-[#1B203D] p-2 text-[#F6F1E9] shadow-2xl">
            {workflow && activeQuickReplies.length > 0 && !sending && (
              <div className="mb-2 border-b border-[#E9CD92]/15 pb-2">
                <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E9CD92]">
                  Sugerencias para este paso
                </p>
                <div className="space-y-1">
                  {activeQuickReplies.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendMessage(chip)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs text-[#F6F1E9] transition hover:bg-[#272D52]"
                    >
                      <span className="line-clamp-2">{chip}</span>
                      <ArrowRight className="h-3 w-3 shrink-0 text-[#E9CD92]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C9CFD6]">
              Cambiar o iniciar proceso
            </p>
            <div className="space-y-1">
              {orderedWorkflows.map((wf) => {
                const isRec = wf.id === recommendedId && wf.id !== "general";
                const isActive = wf.id === workflow;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => startWorkflow(wf.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${
                      isActive ? "bg-[#272D52]" : "hover:bg-[#242A4B]"
                    }`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#12162A] text-[#E9CD92] ring-1 ring-[#E9CD92]/25">
                      <WorkflowIcon id={wf.id} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium text-[#F6F1E9]">
                          {wf.label}
                        </span>
                        {isRec && (
                          <span className="rounded-full bg-[#E9CD92]/15 px-1.5 py-0.5 text-[9px] font-medium text-[#E9CD92]">
                            Recomendado
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[10px] text-[#C9CFD6]">{wf.shortDesc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Dropup Toggle Bar + Remaining Quota */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setDropupOpen((v) => !v)}
            aria-expanded={dropupOpen}
            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#E9CD92]/30 bg-[#1F2442] px-2.5 text-[11px] font-medium text-[#E9CD92] transition hover:border-[#E9CD92]/60 hover:bg-[#272D52]"
          >
            {workflow ? (
              <WorkflowIcon id={workflow} className="h-3 w-3 shrink-0" />
            ) : (
              <Bot className="h-3 w-3 shrink-0" />
            )}
            <span>{activeWorkflowDef ? activeWorkflowDef.label : "Opciones"}</span>
            {workflow && activeQuickReplies.length > 0 && !sending && (
              <span className="text-[10px] text-[#C9CFD6]">
                · {activeQuickReplies.length} sug.
              </span>
            )}
            <ChevronUp
              className={`h-3 w-3 transition-transform ${dropupOpen ? "rotate-180" : ""}`}
            />
          </button>

          {remainingDaily !== null && remainingDaily <= 15 && (
            <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-200">
              {remainingDaily} rest. hoy
            </span>
          )}
        </div>

        {pendingImages.length > 0 && (
          <div className="flex flex-wrap gap-2 pb-1">
            {pendingImages.map((img) => {
              const url = img.publicUrl || publicMediaUrl(img.key);
              return (
                <div
                  key={img.key}
                  className="relative h-14 w-14 overflow-hidden rounded-xl border border-[#E9CD92]/50 bg-[#1F2442] shadow-xs"
                >
                  {url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={url} alt={img.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[10px] text-[#C9CFD6]">
                      Foto
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPendingImages((prev) => prev.filter((item) => item.key !== img.key))
                    }
                    aria-label={`Quitar ${img.name}`}
                    className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#12162A]/90 text-white hover:bg-black"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/gif,image/avif"
          multiple={!workflow || workflow === "product" || workflow === "general"}
          onChange={(e) => {
            if (e.target.files) {
              void uploadFiles(e.target.files);
              e.target.value = "";
            }
          }}
          className="hidden"
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex items-end gap-1.5 rounded-2xl border border-[#E9CD92]/25 bg-[#1B203D] p-1.5 shadow-xs transition focus-within:border-[#E9CD92]/60"
        >
          <button
            type="button"
            disabled={sending || uploadingImages}
            onClick={() => fileInputRef.current?.click()}
            title="Adjuntar fotos"
            aria-label="Adjuntar fotos"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#C9CFD6] transition hover:bg-[#272D52] hover:text-[#E9CD92] disabled:opacity-40"
          >
            {uploadingImages ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#E9CD92]" />
            ) : (
              <ImagePlus className="h-4 w-4" />
            )}
          </button>
          <textarea
            rows={2}
            maxLength={2500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const files = e.clipboardData?.files;
              if (files && files.length > 0) {
                const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
                if (imageFiles.length > 0) {
                  e.preventDefault();
                  void uploadFiles(imageFiles);
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            placeholder="Escribe tu mensaje o arrastra fotos…"
            className="flex-1 resize-none bg-transparent px-1.5 py-1.5 text-sm text-[#F6F1E9] placeholder:text-[#C9CFD6]/60 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || uploadingImages || (!input.trim() && pendingImages.length === 0)}
            aria-label="Enviar mensaje"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E9CD92] text-[#1F2340] transition hover:bg-[#DFC07D] disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
        <p className="text-[10px] text-[#C9CFD6]/75">
          Todo se guarda solo como borrador para visualizarse antes de publicar.
        </p>
      </div>
    </div>
  );

  const previewMsg = previewMsgId ? messages.find((m) => m.id === previewMsgId) ?? null : null;

  return (
    <>
      {workflow && previewMsg?.draft && (
        <AiDraftVisualPreview
          open={Boolean(previewMsg)}
          workflow={workflow}
          draft={previewMsg.draft}
          applying={applyingId === previewMsg.id}
          appliedResult={previewMsg.appliedResult}
          onClose={() => setPreviewMsgId(null)}
          onApply={() => void applyDraft(previewMsg)}
        />
      )}
      {/* Desktop Sticky Right Panel */}
      <aside
        aria-label="Asistente Galene"
        className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[410px] lg:shrink-0 lg:flex-col lg:border-l lg:border-border xl:w-[440px]"
      >
        {panelBody}
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      <div
        className="fixed inset-0 z-50 flex justify-end lg:hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Asistente Galene"
      >
        <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={onClose} />
        <div className="relative z-10 flex h-full w-[min(92vw,420px)] flex-col border-l border-border bg-bg shadow-2xl">
          {panelBody}
        </div>
      </div>
    </>
  );
}
