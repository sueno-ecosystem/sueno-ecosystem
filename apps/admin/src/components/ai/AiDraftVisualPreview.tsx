"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, CheckCircle2, Eye } from "lucide-react";
import { AdminPreviewModal } from "@/components/AdminPreviewModal";
import { formatMinorCurrency, publicMediaUrl } from "@/lib/format";
import type {
  AiWorkflowId,
  AnyWorkflowDraft,
  NewsletterDraft,
  PostDraft,
  ProductDraft,
  SeoDraft,
  TestimonialDraft,
} from "@/lib/ai/workflows";

const TONE_STYLES: Record<
  TestimonialDraft["tone"],
  { bg: string; text: string; pillBg: string; pillText: string }
> = {
  noche: {
    bg: "linear-gradient(155deg, #27304D 0%, #1F2640 50%, #15192D 100%)",
    text: "#F6F1E9",
    pillBg: "#F6F1E9",
    pillText: "#1F2340",
  },
  bruma: {
    bg: "linear-gradient(155deg, #526176 0%, #3E4C61 55%, #2B3649 100%)",
    text: "#F6F1E9",
    pillBg: "#F6F1E9",
    pillText: "#1F2340",
  },
  alba: {
    bg: "linear-gradient(155deg, #E2E5EC 0%, #C7CDD9 55%, #A6B0C2 100%)",
    text: "#1F2340",
    pillBg: "#FFFFFF",
    pillText: "#1F2340",
  },
  piedra: {
    bg: "linear-gradient(155deg, #EAE4DC 0%, #DDD5C9 55%, #C9BEB0 100%)",
    text: "#1F2340",
    pillBg: "#FFFFFF",
    pillText: "#1F2340",
  },
  pizarra: {
    bg: "linear-gradient(155deg, #2E344D 0%, #23283F 55%, #181B2E 100%)",
    text: "#F6F1E9",
    pillBg: "#F6F1E9",
    pillText: "#1F2340",
  },
};

function RenderPostBlocks({ blocks }: { blocks: PostDraft["body_es"] }) {
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-[#2C314D]">
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return block.level === 3 ? (
            <h3 key={idx} className="pt-2 font-serif text-xl font-medium text-[#1F2340]">
              {block.text}
            </h3>
          ) : (
            <h2 key={idx} className="pt-3 font-serif text-2xl font-medium text-[#1F2340]">
              {block.text}
            </h2>
          );
        }
        if (block.type === "quote") {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[#B8893E] bg-[#F4EFE6] px-4 py-3 font-serif text-lg italic text-[#1F2340]"
            >
              {block.text}
            </blockquote>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={idx} className="list-disc space-y-1.5 pl-5">
              {block.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={idx}>{block.text}</p>;
      })}
    </div>
  );
}

function RenderEmailBlocks({ blocks }: { blocks: NewsletterDraft["blocks"] }) {
  return (
    <div className="space-y-4">
      {blocks.map((b, idx) => {
        if (b.type === "heading") {
          return (
            <h2 key={idx} className="font-serif text-2xl font-medium text-[#1F2340]">
              {b.text}
            </h2>
          );
        }
        if (b.type === "quote") {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[#B8893E] bg-[#F4EFE6] px-4 py-3 font-serif text-base italic text-[#1F2340]"
            >
              {b.text}
            </blockquote>
          );
        }
        if (b.type === "list") {
          return (
            <ul key={idx} className="list-disc space-y-1.5 pl-5 text-sm text-[#2C314D]">
              {b.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          );
        }
        if (b.type === "button") {
          const isGold = b.style === "gold";
          return (
            <div key={idx} className="pt-1">
              <span
                className={`inline-flex rounded-full px-5 py-2.5 text-xs font-semibold ${
                  isGold
                    ? "bg-[#B8893E] text-[#1F2340]"
                    : "bg-[#1F2340] text-[#F6F1E9]"
                }`}
              >
                {b.label}
              </span>
            </div>
          );
        }
        if (b.type === "divider") {
          return <hr key={idx} className="border-[#E6E0D6]" />;
        }
        return (
          <p key={idx} className="whitespace-pre-line text-sm leading-relaxed text-[#2C314D]">
            {b.text}
          </p>
        );
      })}
    </div>
  );
}

function titleForWorkflow(workflow: AiWorkflowId): string {
  if (workflow === "product") return "Producto Galene (Borrador)";
  if (workflow === "post") return "Publicación Diario de las 4am (Borrador)";
  if (workflow === "newsletter") return "Newsletter Resend (Borrador)";
  if (workflow === "testimonial") return "Testimonio (Borrador)";
  if (workflow === "seo") return "SEO del sitio (Borrador)";
  return "Vista previa";
}

export function AiDraftVisualPreview({
  open,
  workflow,
  draft,
  applying,
  appliedResult,
  onClose,
  onApply,
}: {
  open: boolean;
  workflow: AiWorkflowId;
  draft: AnyWorkflowDraft | null;
  applying: boolean;
  appliedResult?: { label: string; redirectTo: string } | null;
  onClose: () => void;
  onApply: () => void;
}) {
  const [previewLocale, setPreviewLocale] = useState<"es" | "en">("es");
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  if (!draft) return null;

  const isBilingual = workflow === "post" || workflow === "testimonial" || workflow === "seo";

  return (
    <AdminPreviewModal open={open} title={titleForWorkflow(workflow)} onClose={onClose}>
      {/* Draft Banner + ES/EN switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E0D6] bg-[#F4EFE6] px-5 py-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B8893E]/20 px-3 py-1 text-[11px] font-medium text-[#6B5430]">
          <Eye className="h-3.5 w-3.5" />
          <span>Borrador — nada sale en vivo hasta que tú lo publiques</span>
        </span>

        {isBilingual && (
          <div className="inline-flex rounded-md border border-[#D8C5A0] bg-[#FBF8F3] p-0.5 text-[11px]">
            {(["es", "en"] as const).map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setPreviewLocale(loc)}
                className={`rounded px-2.5 py-1 uppercase transition ${
                  previewLocale === loc
                    ? "bg-[#161A31] font-semibold text-[#F6F1E9]"
                    : "text-[#5A6B7E]"
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Rendered Content Preview */}
      <div className="space-y-6 px-5 py-7 sm:px-8">
        {workflow === "product" && (() => {
          const p = draft as ProductDraft;
          const clampedIdx =
            p.images.length > 0 ? Math.min(activeImageIdx, p.images.length - 1) : 0;
          const activeImg = p.images[clampedIdx] ?? null;
          const activeUrl = activeImg ? publicMediaUrl(activeImg.r2_key) : null;

          return (
            <div className="space-y-6">
              <div className="grid gap-6 @md:grid-cols-2">
                <div className="space-y-2.5">
                  {activeUrl ? (
                    <div className="aspect-[4/5] overflow-hidden rounded-2xl border border-[#E6E0D6] bg-[#F4EFE6]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeUrl}
                        alt={activeImg?.alt || p.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex aspect-[4/5] flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8C5A0] bg-[#F4EFE6] p-6 text-center">
                      <p className="font-serif text-lg text-[#1F2340]">Fotos del producto</p>
                      <p className="mt-1 text-xs text-[#5A6B7E]">
                        Puedes subirlas en el editor de producto o adjuntarlas en el chat.
                      </p>
                    </div>
                  )}

                  {p.images.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {p.images.map((img, idx) => {
                        const thumbUrl = publicMediaUrl(img.r2_key);
                        if (!thumbUrl) return null;
                        return (
                          <button
                            key={img.r2_key}
                            type="button"
                            onClick={() => setActiveImageIdx(idx)}
                            className={`h-14 w-14 overflow-hidden rounded-lg border-2 transition ${
                              idx === clampedIdx
                                ? "border-[#B8893E]"
                                : "border-transparent opacity-75 hover:opacity-100"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={thumbUrl}
                              alt={img.alt || p.name}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-block rounded-full bg-[#EFE7D9] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8A6528]">
                      Galene Atelier
                    </span>
                    {typeof p.stock === "number" && (
                      <span className="rounded-full bg-[#EFE7D9] px-2.5 py-0.5 text-[10px] font-medium text-[#5A6B7E]">
                        Stock inicial: {p.stock}
                      </span>
                    )}
                  </div>
                  <h1 className="font-serif text-3xl font-medium leading-[1.08] text-[#1F2340]">
                    {p.name}
                  </h1>
                  {p.price && (
                    <p className="text-lg font-medium text-[#1F2340]">
                      {formatMinorCurrency(p.price.amount_minor, p.price.currency)}
                    </p>
                  )}
                  <p className="text-sm leading-relaxed text-[#33384F]">{p.description}</p>

                  {p.options.length > 0 && (
                    <div className="space-y-2 rounded-xl border border-[#E6E0D6] bg-white/70 p-3.5">
                      {p.options.map((opt, oIdx) => (
                        <div key={oIdx} className="space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A6528]">
                            {opt.name}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {opt.values.map((val, vIdx) => (
                              <span
                                key={vIdx}
                                className="rounded-full border border-[#D8C5A0] bg-[#FBF8F3] px-2.5 py-0.5 text-[11px] text-[#1F2340]"
                              >
                                {val}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {p.why_we_made_it && (
                    <div className="rounded-xl border border-[#E6E0D6] bg-white/80 p-3.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A6528]">
                        Por qué lo creamos
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#33384F]">
                        {p.why_we_made_it}
                      </p>
                    </div>
                  )}

                  {p.characteristics.length > 0 && (
                    <dl className="divide-y divide-[#E6E0D6] rounded-xl border border-[#E6E0D6] bg-white/60 text-xs">
                      {p.characteristics.map((c, idx) => (
                        <div key={idx} className="flex justify-between gap-4 px-3.5 py-2">
                          <dt className="font-medium text-[#5A6B7E]">{c.label}</dt>
                          <dd className="text-right text-[#1F2340]">{c.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </div>
              </div>

              <div className="grid gap-3 border-t border-[#E6E0D6] pt-5 text-xs @md:grid-cols-3">
                {p.measurements && (
                  <div className="rounded-xl border border-[#E6E0D6] bg-white/70 p-3.5">
                    <p className="font-semibold text-[#1F2340]">Medidas</p>
                    <p className="mt-1 text-[#5A6B7E]">{p.measurements}</p>
                  </div>
                )}
                {p.care_instructions && (
                  <div className="rounded-xl border border-[#E6E0D6] bg-white/70 p-3.5">
                    <p className="font-semibold text-[#1F2340]">Cuidados</p>
                    <p className="mt-1 text-[#5A6B7E]">{p.care_instructions}</p>
                  </div>
                )}
                {p.shipping_returns_policy && (
                  <div className="rounded-xl border border-[#E6E0D6] bg-white/70 p-3.5">
                    <p className="font-semibold text-[#1F2340]">Envíos y devoluciones</p>
                    <p className="mt-1 text-[#5A6B7E]">{p.shipping_returns_policy}</p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Vista previa en Google
                </p>
                <p className="mt-1 text-base text-[#1A0DAB]">{p.seo_title}</p>
                <p className="mt-0.5 text-xs text-[#4D5156]">{p.seo_description}</p>
              </div>
            </div>
          );
        })()}

        {workflow === "post" && (() => {
          const post = draft as PostDraft;
          const isEn = previewLocale === "en";
          const title = isEn ? post.title_en : post.title_es;
          const excerpt = isEn ? post.excerpt_en : post.excerpt_es;
          const blocks = isEn ? post.body_en : post.body_es;
          const coverUrl = post.cover_key ? publicMediaUrl(post.cover_key) : null;
          return (
            <article className="mx-auto max-w-[640px] space-y-5">
              {coverUrl && (
                <div className="aspect-[16/9] overflow-hidden rounded-2xl border border-[#E6E0D6]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverUrl} alt={title} className="h-full w-full object-cover" />
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-full bg-[#EFE7D9] px-2.5 py-0.5 font-semibold uppercase tracking-[0.14em] text-[#8A6528]">
                  {post.post_type} · {post.pillar}
                </span>
                <span className="text-[#5A6B7E]">Diario de las 4am</span>
              </div>
              <h1 className="font-serif text-3xl font-medium leading-[1.08] text-[#1F2340] sm:text-4xl">
                {title}
              </h1>
              <p className="text-base leading-relaxed text-[#5A6B7E]">{excerpt}</p>
              <hr className="border-[#E6E0D6]" />
              <RenderPostBlocks blocks={blocks} />

              <div className="mt-6 rounded-xl border border-[#E5E7EB] bg-white p-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Vista previa en Google
                </p>
                <p className="mt-1 text-base text-[#1A0DAB]">{post.seo_title}</p>
                <p className="mt-0.5 text-xs text-[#4D5156]">{post.seo_description}</p>
              </div>
            </article>
          );
        })()}

        {workflow === "newsletter" && (() => {
          const mail = draft as NewsletterDraft;
          return (
            <div className="mx-auto max-w-[560px] overflow-hidden rounded-2xl border border-[#E6E0D6] bg-white shadow-sm">
              <div className="bg-[#161A31] px-6 py-5 text-center text-[#F6F1E9]">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#E9CD92]">
                  GALENE
                </p>
                <p className="mt-1.5 text-xs text-[#C9CFD6]">Asunto: {mail.subject}</p>
              </div>
              <div className="p-6">
                <RenderEmailBlocks blocks={mail.blocks} />
              </div>
              <div className="border-t border-[#E6E0D6] bg-[#FBF8F3] px-6 py-4 text-center text-[11px] text-[#5A6B7E]">
                Galene acompaña, no diagnostica · hola@galenesleep.com
              </div>
            </div>
          );
        })()}

        {workflow === "testimonial" && (() => {
          const t = draft as TestimonialDraft;
          const style = TONE_STYLES[t.tone] ?? TONE_STYLES.noche;
          const isEn = previewLocale === "en";
          const photoUrl = t.image_key ? publicMediaUrl(t.image_key) : null;
          return (
            <div className="mx-auto max-w-[360px]">
              <div
                className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-md"
                style={{ background: style.bg, color: style.text }}
              >
                {photoUrl && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoUrl}
                      alt={t.name}
                      className="absolute inset-0 h-full w-full object-cover opacity-35"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/25 to-black/20" />
                  </>
                )}
                <span
                  className="relative z-10 w-fit rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]"
                  style={{ backgroundColor: style.pillBg, color: style.pillText }}
                >
                  {t.name}
                </span>
                <p className="relative z-10 font-serif text-xl leading-snug">
                  &ldquo;{isEn && t.quote_en ? t.quote_en : t.quote_es}&rdquo;
                </p>
                <p className="relative z-10 text-xs opacity-80">
                  {isEn && t.context_en ? t.context_en : t.context_es}
                </p>
              </div>
            </div>
          );
        })()}

        {workflow === "seo" && (() => {
          const seo = draft as SeoDraft;
          const active = previewLocale === "en" ? seo.en : seo.es;
          const ogUrl = seo.og_image_key ? publicMediaUrl(seo.og_image_key) : null;
          const url =
            previewLocale === "en" ? "https://galenesleep.com/en" : "https://galenesleep.com";
          return (
            <div className="mx-auto max-w-[600px] space-y-4">
              {ogUrl && (
                <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ogUrl}
                    alt={active.home_title}
                    className="aspect-[1200/630] w-full object-cover"
                  />
                </div>
              )}
              <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1F2340] font-serif text-sm text-[#F6F1E9]">
                    G
                  </span>
                  <div>
                    <p className="text-xs font-medium text-[#202124]">{active.site_name}</p>
                    <p className="text-[11px] text-[#4D5156]">{url}</p>
                  </div>
                </div>
                <p className="mt-2.5 text-xl text-[#1A0DAB]">{active.home_title}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#4D5156]">
                  {active.home_description}
                </p>
              </div>
              <p className="text-xs text-[#5A6B7E]">
                Subpáginas:{" "}
                <strong className="text-[#1F2340]">
                  {active.title_template.replace("%s", previewLocale === "en" ? "Community" : "Comunidad")}
                </strong>
              </p>
            </div>
          );
        })()}
      </div>

      {/* Bottom Sticky Action Footer inside Preview */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E0D6] bg-[#F4EFE6] px-5 py-4">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] rounded-lg border border-[#DDD5C7] bg-white px-4 text-xs font-medium text-[#1F2340] hover:bg-[#FBF8F3]"
        >
          Seguir ajustando en el chat
        </button>

        {appliedResult ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              <span>{appliedResult.label}</span>
            </span>
            <Link
              href={appliedResult.redirectTo}
              onClick={onClose}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9]"
            >
              <span>Abrir borrador en editor</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <button
            type="button"
            disabled={applying}
            onClick={onApply}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#161A31] px-5 text-xs font-semibold text-[#F6F1E9] hover:bg-[#23284A] disabled:opacity-50"
          >
            <Bot className="h-3.5 w-3.5 text-[#E9CD92]" />
            <span>
              {applying ? "Guardando borrador…" : "Guardar como borrador y abrir editor"}
            </span>
          </button>
        )}
      </div>
    </AdminPreviewModal>
  );
}
