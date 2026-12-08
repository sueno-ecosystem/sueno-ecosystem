"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Mail, RotateCcw, Save } from "lucide-react";
import {
  buildMailtoHref,
  DEFAULT_EMAIL_SENDER,
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
  type EmailSenderConfig,
  type EmailTemplateKey,
  type EmailTemplatesMap,
} from "@/lib/mailto";
import { emailBlocksToPlainText, type EmailBlock } from "@/lib/email-blocks";
import {
  GaleneEmailComposer,
  type EmailComposerVariable,
} from "@/components/email/GaleneEmailComposer";

type StoreTemplateKey = Exclude<EmailTemplateKey, "waitlist">;

const TEMPLATE_META: Record<
  StoreTemplateKey,
  {
    label: string;
    description: string;
    allowReceiptBlock?: boolean;
    vars: EmailComposerVariable[];
  }
> = {
  receipt: {
    label: "Recibo de compra",
    description:
      "Se envía automáticamente apenas Stripe confirma el pago. Incluye la tarjeta de resumen Galene y el enlace al recibo oficial de Stripe.",
    allowReceiptBlock: true,
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
      { token: "{cantidad}", label: "Cantidad" },
      { token: "{total}", label: "Total pagado" },
      { token: "{referencia}", label: "Referencia" },
    ],
  },
  shipped: {
    label: "Pedido enviado",
    description: "Se envía al marcar un pedido como enviado (con transportadora y número de guía).",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
      { token: "{transportadora}", label: "Transportadora" },
      { token: "{guia}", label: "Número de guía" },
    ],
  },
  delivered: {
    label: "Pedido entregado",
    description: "Se envía cuando marcas un pedido como entregado.",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
    ],
  },
  return_received: {
    label: "Devolución",
    description: "Se envía cuando registras una devolución recibida en Pedidos.",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
    ],
  },
  restock: {
    label: "Reposición",
    description:
      "Se usa en Inventario para avisar a quienes pidieron 'Avísame cuando vuelva'.",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
      { token: "{enlace}", label: "Enlace del producto" },
    ],
  },
};

const STORE_KEYS: StoreTemplateKey[] = [
  "receipt",
  "shipped",
  "delivered",
  "return_received",
  "restock",
];

export function EmailTemplatesEditor({
  initialTemplates,
  initialSender = DEFAULT_EMAIL_SENDER,
  canEdit,
}: {
  initialTemplates: EmailTemplatesMap;
  initialSender?: EmailSenderConfig;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [templates, setTemplates] = useState<EmailTemplatesMap>(initialTemplates);
  const [sender, setSender] = useState<EmailSenderConfig>(initialSender);
  const [activeKey, setActiveKey] = useState<StoreTemplateKey>("receipt");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const meta = TEMPLATE_META[activeKey];
  const current = templates[activeKey];

  const sampleRendered = renderEmailTemplate(current, {
    producto: "Antifaz de Seda",
    variante: "Crema",
    cantidad: 1,
    total: "$149.000 COP",
    referencia: "#A4F91C",
    recibo_stripe: "https://pay.stripe.com/receipts/ejemplo",
    transportadora: "Servientrega",
    guia: "9123456789",
    enlace: "https://galenerituals.com/tienda/antifaz-de-seda",
  });

  function updateSubject(subject: string) {
    setTemplates((prev) => ({
      ...prev,
      [activeKey]: { ...prev[activeKey], subject },
    }));
  }

  function updateBlocks(blocks: EmailBlock[]) {
    setTemplates((prev) => ({
      ...prev,
      [activeKey]: {
        ...prev[activeKey],
        blocks,
        body: emailBlocksToPlainText(blocks),
      },
    }));
  }

  function resetCurrent() {
    const def = DEFAULT_EMAIL_TEMPLATES[activeKey];
    setTemplates((prev) => ({
      ...prev,
      [activeKey]: { ...def, blocks: [...def.blocks] },
    }));
  }

  async function saveAll() {
    if (!canEdit) return;
    setSaving(true);
    setToast(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/settings/email-templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...templates, sender }),
      });
      const data = (await res.json()) as {
        templates?: EmailTemplatesMap;
        sender?: EmailSenderConfig;
        error?: string;
      };
      if (!res.ok || !data.templates) {
        throw new Error(data.error ?? "No se pudieron guardar las plantillas.");
      }
      setTemplates(data.templates);
      if (data.sender) setSender(data.sender);
      setToast("Plantillas guardadas. Ya se usan en recibos, pedidos y avisos de reposición.");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudieron guardar las plantillas.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#8A6528]">
            Galene · Correos automáticos
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-medium tracking-tight text-fg">
            Plantillas de correo
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            Compón los correos de tienda con bloques compatibles con Gmail y Apple Mail. Para
            escribir a tu lista de espera, usa{" "}
            <Link
              href="/newsletter"
              className="inline-flex items-center gap-0.5 font-medium text-[#8A6528] hover:underline"
            >
              Contenido → Newsletter
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildMailtoHref({
              subject: sampleRendered.subject,
              body: sampleRendered.body,
            })}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent"
          >
            <Mail className="h-3.5 w-3.5 text-[#8A6528]" />
            <span>Probar en mi correo</span>
          </a>

          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveAll()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#161A31] px-4 text-xs font-semibold text-[#F6F1E9] transition hover:bg-[#23284A] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5 text-[#E9CD92]" />
              <span>{saving ? "Guardando…" : "Guardar plantillas"}</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Personal CEO / Founder Sender Identity */}
      <div className="rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-4 text-[#1F2340]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A6528]">
              Remitente personal
            </p>
            <p className="text-xs text-[#5A6B7E]">
              Tus correos salen con tu nombre para generar cercanía y confianza; cuando una clienta
              responda, llegará directo a tu bandeja.
            </p>
          </div>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#5A6B7E]">
              Nombre visible en la bandeja (ej. «Ana de Galene»)
            </label>
            <input
              type="text"
              disabled={!canEdit}
              maxLength={80}
              value={sender.name}
              onChange={(e) => setSender((s) => ({ ...s, name: e.target.value }))}
              placeholder="Ej. Ana de Galene"
              className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-medium text-[#5A6B7E]">
              Correo al que llegan las respuestas (Reply-To)
            </label>
            <input
              type="email"
              disabled={!canEdit}
              maxLength={160}
              value={sender.replyTo}
              onChange={(e) => setSender((s) => ({ ...s, replyTo: e.target.value }))}
              placeholder="tu@galenerituals.com"
              className="h-9 w-full rounded-lg border border-[#DDD5C7] bg-white px-3 text-xs text-[#1F2340] focus:border-[#B8893E] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Template Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {STORE_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setActiveKey(k)}
              className={`inline-flex min-h-[36px] items-center rounded-lg px-3.5 text-xs font-medium transition ${
                activeKey === k
                  ? "bg-[#161A31] text-[#E9CD92] shadow-xs"
                  : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
              }`}
            >
              {TEMPLATE_META[k].label}
            </button>
          ))}
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={resetCurrent}
            className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Restaurar original</span>
          </button>
        )}
      </div>

      <p className="text-xs text-fg-muted">{meta.description}</p>

      {/* Visual Galene Email Block Composer */}
      <GaleneEmailComposer
        key={activeKey}
        subject={current.subject}
        onSubjectChange={updateSubject}
        blocks={current.blocks}
        onBlocksChange={updateBlocks}
        variables={meta.vars}
        canEdit={canEdit}
        allowReceiptBlock={Boolean(meta.allowReceiptBlock)}
        senderName={sender.name}
      />
    </div>
  );
}
