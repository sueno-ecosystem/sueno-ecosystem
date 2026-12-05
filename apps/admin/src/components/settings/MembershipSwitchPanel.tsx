"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { AuditHistoryTab } from "@/components/AuditHistoryTab";

export function MembershipSwitchPanel({
  initialEnabled,
  isOwner,
}: {
  initialEnabled: boolean;
  isOwner: boolean;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nextValue = !enabled;

  async function applyToggle() {
    if (!isOwner) return;
    setBusy(true);
    setErrorMsg(null);
    setToast(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("app_settings")
      .upsert(
        {
          key: "membership_enabled",
          value: nextValue,
          is_public: true,
        },
        { onConflict: "key" }
      );
    setBusy(false);
    setConfirmOpen(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setEnabled(nextValue);
    setToast(
      nextValue
        ? "Membresía activada. El contenido marcado como 'miembros' vuelve a requerir membresía activa."
        : "Membresía desactivada. Todo el contenido publicado es gratuito."
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Ajustes</h1>
        <p className="text-sm text-fg-muted">
          Interruptores globales de la plataforma (solo propietario, con registro en auditoría).
        </p>
      </div>

      {toast && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
          {errorMsg}
        </div>
      )}

      <section className="space-y-4 rounded-lg border border-border bg-bg p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-accent" />
              <h2 className="text-sm font-semibold text-fg">Modo membresía</h2>
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                  enabled
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "border-border bg-bg-subtle text-fg-muted"
                }`}
              >
                {enabled ? "Activa" : "Desactivada (Fase 1 · todo gratis)"}
              </span>
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-fg-muted">
              Controla si Galene requiere una membresía paga para leer publicaciones de miembros,
              ver videos privados, comentar o dar me gusta. La tienda de productos físicos sigue
              activa independientemente de este interruptor.
            </p>
          </div>

          {isOwner && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmOpen(true)}
              className={`min-h-[42px] shrink-0 rounded-md px-4 text-xs font-medium transition disabled:opacity-50 ${
                enabled
                  ? "border border-border bg-bg-subtle text-fg hover:border-accent"
                  : "bg-accent text-accent-fg hover:opacity-90"
              }`}
            >
              {enabled ? "Desactivar membresía" : "Activar membresía"}
            </button>
          )}
        </div>

        <div className="flex items-start gap-2.5 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-medium">Qué cambia al mover este interruptor:</p>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>
                <strong>Desactivada (Fase 1):</strong> todas las publicaciones, episodios y videos
                publicados son gratuitos; cualquier cuenta gratuita con correo verificado puede
                comentar y dar me gusta.
              </li>
              <li>
                <strong>Activa (Fase 2):</strong> el contenido marcado como{" "}
                <code>members</code> vuelve a requerir membresía activa (<code>is_active_member()</code>),
                y los comentarios/me gusta pasan a ser exclusivos para miembros activos.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
          Historial de cambios
        </h3>
        <AuditHistoryTab tableName="app_settings" rowId="membership_enabled" />
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title={nextValue ? "¿Activar la membresía?" : "¿Desactivar la membresía?"}
        description={
          nextValue
            ? "Las publicaciones y videos con acceso 'members', así como comentar y dar me gusta, pasarán a requerir una membresía activa de inmediato."
            : "Todo el contenido publicado (incluidos videos y artículos marcados como 'members') pasará a ser gratuito de inmediato."
        }
        confirmLabel={nextValue ? "Activar membresía" : "Desactivar membresía"}
        destructive={nextValue}
        loading={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void applyToggle()}
      />
    </div>
  );
}
