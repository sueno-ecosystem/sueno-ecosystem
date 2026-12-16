"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Handshake, Plus, Shield, Trash2, Users } from "lucide-react";
import type { Database } from "@galene/shared";
import type { AdminRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { removeAdminAction, updateAdminRoleAction } from "@/app/actions/admin";
import { formatDateTime } from "@/lib/format";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";

type AdminRow = Database["public"]["Tables"]["admins"]["Row"];
type PartnerRow = Database["public"]["Tables"]["partners"]["Row"];
type PartnerDealRow = Database["public"]["Tables"]["partner_deals"]["Row"];

export interface TeamAdminItem extends AdminRow {
  email: string | null;
  lastSignInAt: string | null;
}

export interface PartnerCardItem extends PartnerRow {
  productCount: number;
  deal: PartnerDealRow | null;
}

const ROLE_LABELS: Record<AdminRole, string> = {
  owner: "Propietario",
  editor: "Editor",
  reviewer: "Revisor",
};

const PARTNER_FILTERS = ["all", "active", "prospect", "paused", "ended"] as const;
const PARTNER_FILTER_LABELS: Record<(typeof PARTNER_FILTERS)[number], string> = {
  all: "Todos",
  active: "Activos",
  prospect: "Prospectos",
  paused: "Pausados",
  ended: "Finalizados",
};

function formatCommission(deal: PartnerDealRow | null): string | null {
  if (!deal || deal.commission_type === "none" || deal.commission_value === null) return null;
  if (deal.commission_type === "percent") return `${deal.commission_value}% comisión`;
  return `$${Number(deal.commission_value).toFixed(2)} por venta`;
}

export function TeamManager({
  initialAdmins,
  initialPartners = [],
  currentUserId,
  currentEmail,
  currentRole,
  initialTab = "galene",
}: {
  initialAdmins: TeamAdminItem[];
  initialPartners?: PartnerCardItem[];
  currentUserId: string;
  currentEmail?: string | null;
  currentRole: AdminRole;
  initialTab?: "galene" | "aliados";
}) {
  const router = useRouter();
  const isOwner = currentRole === "owner";
  const canEdit = currentRole === "owner" || currentRole === "editor";

  const [tab, setTab] = useState<"galene" | "aliados">(initialTab);
  const [admins, setAdmins] = useState<TeamAdminItem[]>(initialAdmins);
  const [partners, setPartners] = useState<PartnerCardItem[]>(initialPartners);
  const [partnerFilter, setPartnerFilter] =
    useState<(typeof PARTNER_FILTERS)[number]>("all");

  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Invite Admin state
  const [newAdminOpen, setNewAdminOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [newRole, setNewRole] = useState<AdminRole>("editor");
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [pendingChange, setPendingChange] = useState<{
    userId: string;
    nextRole?: AdminRole;
    remove?: boolean;
  } | null>(null);

  // Add Partner state
  const [newPartnerOpen, setNewPartnerOpen] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [partnerWebsite, setPartnerWebsite] = useState("");
  const [creatingPartner, setCreatingPartner] = useState(false);

  const filteredPartners = useMemo(
    () => partners.filter((p) => partnerFilter === "all" || p.status === partnerFilter),
    [partners, partnerFilter]
  );

  const trimmedInviteEmail = inviteEmail.trim().toLowerCase();
  const looksExternalEmail =
    trimmedInviteEmail.includes("@") &&
    trimmedInviteEmail.includes(".") &&
    !trimmedInviteEmail.endsWith("@galenesleep.com");

  async function inviteAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner || !trimmedInviteEmail) return;
    setSavingAdmin(true);
    setToast(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/team/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedInviteEmail, role: newRole }),
      });
      const json = (await res.json()) as {
        data?: TeamAdminItem;
        invited?: boolean;
        error?: string;
      };
      if (!res.ok || !json.data) {
        setErrorMsg(json.error ?? "No se pudo invitar al miembro.");
        return;
      }
      setAdmins((prev) => [...prev, json.data!]);
      setInviteEmail("");
      setNewAdminOpen(false);
      const roleLabel = ROLE_LABELS[newRole] ?? newRole;
      setToast(
        json.invited
          ? `Invitación enviada a ${json.data.email ?? trimmedInviteEmail} (${roleLabel}). Ya puede entrar con el enlace o con Google.`
          : `Acceso otorgado a ${json.data.email ?? trimmedInviteEmail} (${roleLabel}). Ya puede entrar con su cuenta o Google.`
      );
      router.refresh();
    } catch {
      setErrorMsg("No se pudo enviar la invitación.");
    } finally {
      setSavingAdmin(false);
    }
  }

  async function confirmChange() {
    if (!isOwner || !pendingChange) return;
    setSavingAdmin(true);
    setToast(null);
    setErrorMsg(null);

    if (pendingChange.remove) {
      const res = await removeAdminAction(pendingChange.userId);
      setSavingAdmin(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setAdmins((prev) => prev.filter((a) => a.user_id !== pendingChange.userId));
        setToast("Acceso removido.");
        router.refresh();
      }
      setPendingChange(null);
      return;
    }

    if (pendingChange.nextRole) {
      const res = await updateAdminRoleAction(pendingChange.userId, pendingChange.nextRole);
      setSavingAdmin(false);
      if (res.error || !res.data) {
        setErrorMsg(res.error ?? "No se pudo cambiar el rol.");
      } else {
        setAdmins((prev) =>
          prev.map((a) =>
            a.user_id === pendingChange.userId
              ? { ...a, role: res.data!.role }
              : a
          )
        );
        setToast("Rol actualizado.");
        router.refresh();
      }
      setPendingChange(null);
    }
  }

  async function createPartner(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || !partnerName.trim()) return;
    setCreatingPartner(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("partners")
        .insert({
          name: partnerName.trim(),
          website: partnerWebsite.trim() || null,
        })
        .select("*")
        .single();
      if (error || !data) throw error ?? new Error("No se pudo crear el aliado.");
      setPartners((prev) =>
        [...prev, { ...data, productCount: 0, deal: null }].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setPartnerName("");
      setPartnerWebsite("");
      setNewPartnerOpen(false);
      setToast(`Aliado "${data.name}" agregado.`);
      router.push(`/partners/${data.id}`);
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo crear el aliado.");
    } finally {
      setCreatingPartner(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Equipo y aliados</h1>
          <p className="text-sm text-fg-muted">
            Personas con acceso al panel de Galene y marcas aliadas de La Selección.
          </p>
        </div>

        {tab === "galene" && isOwner && (
          <button
            type="button"
            onClick={() => setNewAdminOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Invitar al equipo</span>
          </button>
        )}

        {tab === "aliados" && canEdit && (
          <button
            type="button"
            onClick={() => setNewPartnerOpen((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-accent px-3.5 text-xs font-medium text-accent-fg hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo aliado</span>
          </button>
        )}
      </div>

      {/* Group Tabs: Equipo Galene · Aliados */}
      <div className="flex items-center gap-1 border-b border-border pb-2">
        <button
          type="button"
          onClick={() => setTab("galene")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition ${
            tab === "galene"
              ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
              : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
          }`}
        >
          <Shield className="h-3.5 w-3.5 text-accent" />
          <span>Equipo Galene ({admins.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("aliados")}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition ${
            tab === "aliados"
              ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
              : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
          }`}
        >
          <Handshake className="h-3.5 w-3.5 text-accent" />
          <span>Aliados ({partners.length})</span>
        </button>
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

      {/* TAB 1: EQUIPO GALENE */}
      {tab === "galene" ? (
        <div className="space-y-4">
          {newAdminOpen && isOwner && (
            <form
              onSubmit={(e) => void inviteAdmin(e)}
              className="space-y-3 rounded-2xl border border-accent/40 bg-bg-subtle p-5"
            >
              <div>
                <p className="text-xs font-semibold text-fg">Invitar miembro al equipo Galene</p>
                <p className="mt-0.5 text-[11px] text-fg-muted">
                  Enviaremos una invitación por correo desde hola@galenesleep.com y quedará con
                  acceso inmediato en el panel.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="nombre@galenesleep.com"
                  className="h-10 rounded-lg border border-border bg-bg px-3 text-sm text-fg placeholder:text-fg-muted/60"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as AdminRole)}
                  className="h-10 rounded-lg border border-border bg-bg px-3 text-xs text-fg"
                >
                  <option value="editor">Editor</option>
                  <option value="reviewer">Revisor</option>
                  <option value="owner">Propietario</option>
                </select>
                <button
                  type="submit"
                  disabled={savingAdmin || !trimmedInviteEmail}
                  className="h-10 rounded-lg bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
                >
                  {savingAdmin ? "Invitando…" : "Enviar invitación"}
                </button>
              </div>
              {looksExternalEmail && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400">
                  Correo externo — confirma que esta persona debe tener acceso al panel.
                </p>
              )}
            </form>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {admins.map((a) => {
              const isSelf = a.user_id === currentUserId;
              const role = a.role as AdminRole;
              const displayEmail = a.email || (isSelf ? currentEmail : null);
              const initial = (displayEmail?.[0] ?? "G").toUpperCase();
              return (
                <div
                  key={a.user_id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340] shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#161A31] font-serif text-lg text-[#E9CD92]">
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-serif text-xl leading-snug text-[#1F2340]">
                          {displayEmail || (isSelf ? "Tú" : "Miembro Galene")}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5A6B7E]">
                          <span>
                            {isSelf ? "Sesión actual · " : ""}
                            Desde {formatDateTime(a.created_at)}
                          </span>
                          {!isSelf && !a.lastSignInAt && (
                            <span className="rounded bg-[#EFE7D9] px-1.5 py-0.5 text-[10px] font-medium text-[#8A6528]">
                              Pendiente de primer ingreso
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#EFE7D9] px-2.5 py-0.5 text-[11px] font-medium text-[#6B5430]">
                      {ROLE_LABELS[role] ?? role}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6D9C2]/80 pt-3">
                    <span className="truncate font-mono text-[10px] text-[#8E96A4]">
                      ID: {a.user_id.slice(0, 8)}…
                    </span>

                    {isOwner && !isSelf && (
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Cambiar rol"
                          value={role}
                          onChange={(e) =>
                            setPendingChange({
                              userId: a.user_id,
                              nextRole: e.target.value as AdminRole,
                            })
                          }
                          className="h-8 rounded-md border border-[#E6D9C2] bg-white px-2 text-xs text-[#1F2340]"
                        >
                          <option value="owner">Propietario</option>
                          <option value="editor">Editor</option>
                          <option value="reviewer">Revisor</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingChange({ userId: a.user_id, remove: true })
                          }
                          aria-label="Quitar acceso"
                          className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E6D9C2] bg-white text-[#5A6B7E] hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TAB 2: ALIADOS (LA SELECCIÓN) */
        <div className="space-y-4">
          {newPartnerOpen && canEdit && (
            <form
              onSubmit={(e) => void createPartner(e)}
              className="space-y-3 rounded-2xl border border-accent/40 bg-bg-subtle p-5"
            >
              <p className="text-xs font-semibold text-fg">Agregar marca aliada (La Selección)</p>
              <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <input
                  autoFocus
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  placeholder="Nombre de la marca (ej. Atelier Nube)"
                  className="h-10 rounded-lg border border-border bg-bg px-3 text-sm text-fg"
                />
                <input
                  type="url"
                  value={partnerWebsite}
                  onChange={(e) => setPartnerWebsite(e.target.value)}
                  placeholder="https://sitio-del-aliado.com (opcional)"
                  className="h-10 rounded-lg border border-border bg-bg px-3 font-mono text-xs text-fg"
                />
                <button
                  type="submit"
                  disabled={creatingPartner || !partnerName.trim()}
                  className="h-10 rounded-lg bg-accent px-4 text-xs font-medium text-accent-fg hover:opacity-90 disabled:opacity-50"
                >
                  {creatingPartner ? "Creando…" : "Crear aliado"}
                </button>
              </div>
            </form>
          )}

          {/* Partner status filters */}
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-border bg-bg-subtle p-0.5 text-xs w-fit">
            {PARTNER_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPartnerFilter(f)}
                className={`min-h-[30px] rounded px-2.5 py-1 transition ${
                  partnerFilter === f
                    ? "bg-bg font-medium text-fg shadow-xs"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                {PARTNER_FILTER_LABELS[f]}
              </button>
            ))}
          </div>

          {filteredPartners.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-bg p-10 text-center">
              <Users className="mx-auto h-6 w-6 text-fg-muted/60" />
              <p className="mt-2 text-sm font-medium text-fg">
                {partners.length === 0
                  ? "Todavía no hay marcas aliadas"
                  : "No hay aliados con este filtro"}
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Agrega aquí las marcas de La Selección para gestionar sus productos y acuerdos.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPartners.map((p) => {
                const commission = formatCommission(p.deal);
                return (
                  <Link
                    key={p.id}
                    href={`/partners/${p.id}`}
                    className="group flex flex-col justify-between gap-4 rounded-2xl border border-[#E6D9C2] bg-[#FBF8F3] p-5 text-[#1F2340] shadow-xs transition hover:-translate-y-0.5 hover:border-[#B8893E] hover:shadow-md"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-full bg-[#EFE7D9] px-2.5 py-0.5 text-[11px] font-medium text-[#6B5430]">
                          La Selección
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                      <h2 className="font-serif text-2xl leading-snug text-[#1F2340]">
                        {p.name}
                      </h2>
                      {p.website && (
                        <p className="flex items-center gap-1 truncate text-xs text-[#5A6B7E]">
                          <ExternalLink className="h-3 w-3 shrink-0 text-[#B8893E]" />
                          <span className="truncate">
                            {p.website.replace(/^https?:\/\//, "")}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#E6D9C2]/80 pt-3 text-xs">
                      <span className="text-[#5A6B7E]">
                        {p.productCount === 1
                          ? "1 producto"
                          : `${p.productCount} productos`}
                      </span>
                      <span className="font-medium text-[#6B5430] group-hover:underline">
                        {commission ?? "Ver perfil →"}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingChange)}
        title={
          pendingChange?.remove
            ? "¿Quitar acceso a este miembro?"
            : "¿Cambiar el rol de este miembro?"
        }
        description={
          pendingChange?.remove
            ? "Ya no podrá entrar al panel de administración de Galene."
            : `Su nuevo rol será ${
                pendingChange?.nextRole ? ROLE_LABELS[pendingChange.nextRole] : ""
              }.`
        }
        confirmLabel={pendingChange?.remove ? "Quitar acceso" : "Confirmar cambio"}
        destructive={Boolean(pendingChange?.remove)}
        loading={savingAdmin}
        onCancel={() => setPendingChange(null)}
        onConfirm={() => void confirmChange()}
      />
    </div>
  );
}
