"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, RotateCcw, Save } from "lucide-react";
import {
  buildMailtoHref,
  DEFAULT_EMAIL_TEMPLATES,
  renderEmailTemplate,
  type EmailTemplateKey,
  type EmailTemplatesMap,
} from "@/lib/mailto";

const TEMPLATE_META: Record<
  EmailTemplateKey,
  {
    label: string;
    description: string;
    vars: Array<{ token: string; label: string }>;
  }
> = {
  receipt: {
    label: "Recibo de compra",
    description: "Se envía automáticamente al comprador apenas Stripe confirma el pago.",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
      { token: "{total}", label: "Total pagado" },
    ],
  },
  shipped: {
    label: "Pedido enviado",
    description: "Se envía al marcar un pedido como enviado (o al abrir tu correo).",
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
    description: "Se envía cuando registras la devolución recibida en un pedido.",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
    ],
  },
  restock: {
    label: "Reposición",
    description: "Se usa en Inventario para avisar a quienes pidieron 'Avísame cuando vuelva'.",
    vars: [
      { token: "{producto}", label: "Producto" },
      { token: "{variante}", label: "Variante" },
      { token: "{enlace}", label: "Enlace del producto" },
    ],
  },
  waitlist: {
    label: "Lista de espera",
    description: "Se usa en Personas al hacer clic en 'Escribir a la lista'.",
    vars: [],
  },
};

const KEYS: EmailTemplateKey[] = [
  "receipt",
  "shipped",
  "delivered",
  "return_received",
  "restock",
  "waitlist",
];

export function EmailTemplatesEditor({
  initialTemplates,
  canEdit,
}: {
  initialTemplates: EmailTemplatesMap;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [templates, setTemplates] = useState<EmailTemplatesMap>(initialTemplates);
  const [activeKey, setActiveKey] = useState<EmailTemplateKey>("receipt");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const meta = TEMPLATE_META[activeKey];
  const current = templates[activeKey];

  const sampleRendered = renderEmailTemplate(current, {
    producto: "Antifaz de Seda",
    variante: "Crema",
    total: "$149.000 COP",
    transportadora: "Servientrega",
    guia: "9123456789",
    enlace: "https://galenerituals.com/tienda/antifaz-de-seda",
  });

  function updateCurrent(patch: Partial<{ subject: string; body: string }>) {
    setTemplates((prev) => ({
      ...prev,
      [activeKey]: { ...prev[activeKey], ...patch },
    }));
  }

  function insertToken(token: string) {
    updateCurrent({ body: `${current.body}${current.body.endsWith(" ") ? "" : " "}${token}` });
  }

  function resetCurrent() {
    setTemplates((prev) => ({
      ...prev,
      [activeKey]: { ...DEFAULT_EMAIL_TEMPLATES[activeKey] },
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
        body: JSON.stringify(templates),
      });
      const data = (await res.json()) as { templates?: EmailTemplatesMap; error?: string };
      if (!res.ok || !data.templates) {
        throw new Error(data.error ?? "No se pudieron guardar las plantillas.");
      }
      setTemplates(data.templates);
      setToast("Plantillas guardadas. Ya se usan automáticamente en Pedidos, Inventario y Personas.");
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Plantillas de correo</h1>
          <p className="text-sm text-fg-muted">
            Personaliza los mensajes que se abren en tu correo o WhatsApp desde Pedidos, Inventario
            y Lista de espera.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAll()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Guardando…" : "Guardar plantillas"}</span>
          </button>
        )}
      </div>

      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      {/* Template Selector Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border pb-2">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveKey(k)}
            className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition ${
              activeKey === k
                ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
                : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
            }`}
          >
            {TEMPLATE_META[k].label}
          </button>
        ))}
      </div>

      {/* 2-Column Editor + Live Preview */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: Editable Template */}
        <div className="space-y-4 rounded-2xl border border-border bg-bg p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{meta.label}</h2>
              <p className="text-xs text-fg-muted">{meta.description}</p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={resetCurrent}
                className="inline-flex items-center gap-1 text-[11px] text-fg-muted hover:text-fg"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Restaurar original</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">Asunto</label>
            <input
              disabled={!canEdit}
              maxLength={200}
              value={current.subject}
              onChange={(e) => updateCurrent({ subject: e.target.value })}
              className="h-10 w-full rounded-lg border border-border bg-bg-subtle px-3 text-sm text-fg focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-fg">Mensaje</label>
            <textarea
              rows={9}
              disabled={!canEdit}
              maxLength={4000}
              value={current.body}
              onChange={(e) => updateCurrent({ body: e.target.value })}
              className="w-full rounded-lg border border-border bg-bg-subtle px-3 py-2.5 text-sm leading-relaxed text-fg focus:border-accent focus:outline-none"
            />
          </div>

          {meta.vars.length > 0 && canEdit && (
            <div className="space-y-1.5">
              <p className="text-[11px] text-fg-muted">
                Haz clic para insertar un dato automático:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {meta.vars.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    onClick={() => insertToken(v.token)}
                    className="rounded-full border border-border bg-bg-subtle px-2.5 py-1 text-[11px] font-medium text-fg hover:border-accent"
                  >
                    + {v.label} <span className="font-mono text-fg-muted">{v.token}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Galene Preview */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340]">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#E6D9C2] pb-2.5">
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#6B5430]">
                Vista previa con ejemplo
              </span>
              <a
                href={buildMailtoHref({
                  subject: sampleRendered.subject,
                  body: sampleRendered.body,
                })}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B5430] hover:underline"
              >
                <Mail className="h-3 w-3" />
                <span>Probar en mi correo</span>
              </a>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] text-[#5A6B7E]">Asunto:</p>
              <p className="font-serif text-lg leading-snug text-[#1F2340]">
                {sampleRendered.subject}
              </p>
            </div>

            <div className="rounded-xl border border-[#E6E0D6] bg-white p-4">
              <p className="whitespace-pre-line text-xs leading-relaxed text-[#2B3050]">
                {sampleRendered.body}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-[#5A6B7E]">
            Cuando abras el correo desde un pedido o inventario real, los campos como{" "}
            <code className="font-mono">{`{producto}`}</code> y{" "}
            <code className="font-mono">{`{guia}`}</code> se reemplazarán automáticamente.
          </p>
        </div>
      </div>
    </div>
  );
}
