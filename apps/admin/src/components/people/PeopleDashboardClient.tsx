"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Copy, Download, Mail, Users } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { buildMailtoHref, DEFAULT_EMAIL_TEMPLATES, type EmailTemplate } from "@/lib/mailto";

export type WaitlistPerson = {
  id: string;
  email: string;
  created_at: string;
};

export type AccountPerson = {
  id: string;
  display_name: string | null;
  locale: string | null;
  country: string | null;
  marketing_opt_in: boolean;
  created_at: string;
};

/** Escape CSV cells against spreadsheet formula injection per docs/security.md §2.6 */
function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function PeopleDashboardClient({
  waitlist,
  accounts,
  waitlistTemplate,
  initialTab,
}: {
  waitlist: WaitlistPerson[];
  accounts: AccountPerson[];
  waitlistTemplate?: EmailTemplate;
  initialTab: "espera" | "cuentas";
}) {
  const [tab, setTab] = useState<"espera" | "cuentas">(initialTab);
  const [search, setSearch] = useState("");
  const [onlyRecent, setOnlyRecent] = useState(false);
  const [onlyOptIn, setOnlyOptIn] = useState(false);
  const [copiedEmails, setCopiedEmails] = useState(false);

  const [sevenDaysAgo] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000);

  const stats = useMemo(() => {
    const recentWaitlist = waitlist.filter(
      (w) => new Date(w.created_at).getTime() >= sevenDaysAgo
    ).length;
    const recentAccounts = accounts.filter(
      (a) => new Date(a.created_at).getTime() >= sevenDaysAgo
    ).length;
    const optInCount = accounts.filter((a) => a.marketing_opt_in).length;
    return {
      waitlistTotal: waitlist.length,
      recentTotal: recentWaitlist + recentAccounts,
      accountsTotal: accounts.length,
      optInCount,
    };
  }, [waitlist, accounts, sevenDaysAgo]);

  const filteredWaitlist = useMemo(() => {
    const q = search.trim().toLowerCase();
    return waitlist.filter((w) => {
      if (onlyRecent && new Date(w.created_at).getTime() < sevenDaysAgo) return false;
      if (q && !w.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [waitlist, search, onlyRecent, sevenDaysAgo]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter((a) => {
      if (onlyRecent && new Date(a.created_at).getTime() < sevenDaysAgo) return false;
      if (onlyOptIn && !a.marketing_opt_in) return false;
      if (q) {
        const hay = `${a.display_name ?? ""} ${a.country ?? ""} ${a.locale ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accounts, search, onlyRecent, onlyOptIn, sevenDaysAgo]);

  function exportCsv() {
    let csv = "";
    let filename = "";
    if (tab === "espera") {
      const header = ["Correo", "Fecha de registro"].map(escapeCsvCell).join(",");
      const rows = filteredWaitlist.map((w) =>
        [w.email, w.created_at].map(escapeCsvCell).join(",")
      );
      csv = [header, ...rows].join("\n");
      filename = `galene-lista-espera-${new Date().toISOString().slice(0, 10)}.csv`;
    } else {
      const header = ["Nombre", "País", "Idioma", "Novedades por correo", "Registro"]
        .map(escapeCsvCell)
        .join(",");
      const rows = filteredAccounts.map((a) =>
        [
          a.display_name || "Sin nombre",
          a.country || "",
          a.locale || "es",
          a.marketing_opt_in ? "Sí" : "No",
          a.created_at,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
      csv = [header, ...rows].join("\n");
      filename = `galene-cuentas-${new Date().toISOString().slice(0, 10)}.csv`;
    }

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const activeWaitlistTpl = waitlistTemplate ?? DEFAULT_EMAIL_TEMPLATES.waitlist;
  const waitlistMailtoHref = buildMailtoHref({
    bcc: filteredWaitlist.slice(0, 50).map((w) => w.email),
    subject: activeWaitlistTpl.subject,
    body: activeWaitlistTpl.body,
  });

  async function copyWaitlistEmails() {
    const text = filteredWaitlist.map((w) => w.email).join(", ");
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmails(true);
      setTimeout(() => setCopiedEmails(false), 2000);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-fg">Personas</h1>
          <p className="text-sm text-fg-muted">
            Lista de espera y cuentas creadas en Galene (el diario siempre permanece privado en cada
            dispositivo).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/newsletter?audience=waitlist"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#161A31] px-3.5 text-xs font-semibold text-[#F6F1E9] transition hover:bg-[#23284A]"
          >
            <Mail className="h-3.5 w-3.5 text-[#E9CD92]" />
            <span>Escribir newsletter</span>
          </Link>
          {tab === "espera" && filteredWaitlist.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => void copyWaitlistEmails()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs text-fg hover:border-accent"
              >
                {copiedEmails ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedEmails ? "Correos copiados" : "Copiar correos"}</span>
              </button>
              <a
                href={waitlistMailtoHref}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 text-xs text-fg-muted hover:border-accent hover:text-fg"
              >
                <span>Abrir en mi correo</span>
              </a>
            </>
          )}
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-3 text-xs font-medium text-fg hover:border-accent"
          >
            <Download className="h-3.5 w-3.5 text-accent" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Galene KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setTab("espera");
            setOnlyRecent(false);
          }}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Lista de espera</p>
          <p className="mt-1 font-serif text-2xl text-fg">{stats.waitlistTotal}</p>
        </button>
        <button
          type="button"
          onClick={() => setOnlyRecent((v) => !v)}
          className={`rounded-xl border p-4 text-left transition ${
            onlyRecent
              ? "border-accent bg-accent/10"
              : "border-border bg-bg-subtle hover:border-accent"
          }`}
        >
          <p className="text-[11px] font-medium text-fg-muted">Nuevos (7 días)</p>
          <p className="mt-1 font-serif text-2xl text-accent">{stats.recentTotal}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("cuentas");
            setOnlyOptIn(false);
          }}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Cuentas creadas</p>
          <p className="mt-1 font-serif text-2xl text-fg">{stats.accountsTotal}</p>
        </button>
        <button
          type="button"
          onClick={() => {
            setTab("cuentas");
            setOnlyOptIn(true);
          }}
          className="rounded-xl border border-border bg-bg-subtle p-4 text-left transition hover:border-accent"
        >
          <p className="text-[11px] font-medium text-fg-muted">Aceptan novedades</p>
          <p className="mt-1 font-serif text-2xl text-fg">{stats.optInCount}</p>
        </button>
      </div>

      {/* Tabs + Search + Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("espera")}
            className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition ${
              tab === "espera"
                ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
                : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
            }`}
          >
            Lista de espera ({waitlist.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("cuentas")}
            className={`inline-flex min-h-[36px] items-center rounded-md px-3 text-xs font-medium transition ${
              tab === "cuentas"
                ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
                : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
            }`}
          >
            Cuentas ({accounts.length})
          </button>

          <label className="ml-2 flex items-center gap-1.5 text-xs text-fg-muted">
            <input
              type="checkbox"
              checked={onlyRecent}
              onChange={(e) => setOnlyRecent(e.target.checked)}
            />
            <span>Últimos 7 días</span>
          </label>

          {tab === "cuentas" && (
            <label className="ml-2 flex items-center gap-1.5 text-xs text-fg-muted">
              <input
                type="checkbox"
                checked={onlyOptIn}
                onChange={(e) => setOnlyOptIn(e.target.checked)}
              />
              <span>Solo con novedades</span>
            </label>
          )}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tab === "espera" ? "Buscar correo…" : "Buscar nombre o país…"}
          className="h-9 w-full rounded-md border border-border bg-bg px-3 text-xs text-fg placeholder:text-fg-muted sm:w-56"
        />
      </div>

      {/* Tab Content */}
      {tab === "espera" ? (
        filteredWaitlist.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-bg p-10 text-center">
            <Users className="mx-auto h-6 w-6 text-fg-muted/60" />
            <p className="mt-2 text-sm font-medium text-fg">
              {waitlist.length === 0
                ? "Aún no hay registros en la lista de espera"
                : "No hay correos que coincidan con este filtro"}
            </p>
            <p className="mt-1 text-xs text-fg-muted">
              Cuando alguien deje su correo en la página principal, aparecerá aquí.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-bg">
            {filteredWaitlist.map((w) => (
              <div
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs hover:bg-bg-subtle/50"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg-muted font-serif text-sm font-semibold text-fg">
                    {w.email[0]?.toUpperCase() || "G"}
                  </span>
                  <div>
                    <p className="font-medium text-fg">{w.email}</p>
                    <p className="text-[11px] text-fg-muted">{formatDateTime(w.created_at)}</p>
                  </div>
                </div>
                <a
                  href={buildMailtoHref({
                    to: w.email,
                    subject: "Hola desde Galene",
                    body: "Hola,\n\nGracias por sumarte a Galene.\n\nCon calma,\nEquipo Galene",
                  })}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-border bg-bg-subtle px-2.5 text-[11px] text-fg-muted hover:border-accent hover:text-fg"
                >
                  <Mail className="h-3 w-3" />
                  <span>Escribir</span>
                </a>
              </div>
            ))}
          </div>
        )
      ) : filteredAccounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-bg p-10 text-center">
          <Users className="mx-auto h-6 w-6 text-fg-muted/60" />
          <p className="mt-2 text-sm font-medium text-fg">
            {accounts.length === 0
              ? "Todavía no hay cuentas creadas"
              : "No hay cuentas que coincidan con este filtro"}
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            Las cuentas que se registren en la comunidad aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-bg">
          {filteredAccounts.map((pr) => {
            const displayName = pr.display_name || "Sin nombre";
            return (
              <div
                key={pr.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-bg-subtle/50"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg-muted font-serif text-sm font-semibold text-fg">
                    {displayName[0]?.toUpperCase() || "G"}
                  </span>
                  <div>
                    <p className="font-medium text-fg">{displayName}</p>
                    <p className="text-[11px] text-fg-muted">
                      {(pr.locale || "es").toUpperCase()}
                      {pr.country ? ` · ${pr.country}` : ""} · {formatDateTime(pr.created_at)}
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    pr.marketing_opt_in
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-bg-subtle text-fg-muted"
                  }`}
                >
                  {pr.marketing_opt_in ? "Acepta novedades" : "Sin novedades"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
