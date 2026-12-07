import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const [supabase, params] = await Promise.all([createClient(), searchParams]);
  const activeTab = params.tab === "cuentas" ? "cuentas" : "espera";

  const [{ data: waitlist }, { data: profiles }] = await Promise.all([
    supabase
      .from("waitlist")
      .select("id, email, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("profiles")
      .select("id, display_name, locale, country, marketing_opt_in, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const waitlistRows = waitlist ?? [];
  const profileRows = profiles ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Personas</h1>
        <p className="text-sm text-fg-muted">
          Personas inscritas en la lista de espera y cuentas creadas en Galene.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-border pb-2">
        <Link
          href="/people?tab=espera"
          className={`inline-flex min-h-[38px] items-center rounded-md px-3 text-xs font-medium ${
            activeTab === "espera"
              ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
              : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
          }`}
        >
          Lista de espera ({waitlistRows.length})
        </Link>
        <Link
          href="/people?tab=cuentas"
          className={`inline-flex min-h-[38px] items-center rounded-md px-3 text-xs font-medium ${
            activeTab === "cuentas"
              ? "bg-accent/15 text-fg ring-1 ring-inset ring-accent/40"
              : "text-fg-muted hover:bg-bg-subtle hover:text-fg"
          }`}
        >
          Cuentas ({profileRows.length})
        </Link>
      </div>

      {activeTab === "espera" ? (
        waitlistRows.length === 0 ? (
          <div className="rounded-xl border border-border bg-bg p-10 text-center">
            <p className="text-sm font-medium text-fg">Aún no hay registros en la lista de espera</p>
            <p className="mt-1 text-xs text-fg-muted">
              Cuando alguien deje su correo en la página principal, aparecerá aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-bg">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Correo</th>
                  <th className="px-4 py-2.5 font-medium">Fecha de registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {waitlistRows.map((w) => (
                  <tr key={w.id} className="hover:bg-bg-subtle">
                    <td className="px-4 py-3 font-medium text-fg">{w.email}</td>
                    <td className="px-4 py-3 text-fg-muted">{formatDateTime(w.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : profileRows.length === 0 ? (
        <div className="rounded-xl border border-border bg-bg p-10 text-center">
          <p className="text-sm font-medium text-fg">Todavía no hay cuentas creadas</p>
          <p className="mt-1 text-xs text-fg-muted">
            Las cuentas gratuitas que se registren en la comunidad aparecerán aquí (sin datos
            privados del diario).
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-bg">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-border bg-bg-subtle text-xs text-fg-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Nombre</th>
                <th className="px-4 py-2.5 font-medium">Idioma</th>
                <th className="px-4 py-2.5 font-medium">Novedades por correo</th>
                <th className="px-4 py-2.5 font-medium">Registro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {profileRows.map((pr) => (
                <tr key={pr.id} className="hover:bg-bg-subtle">
                  <td className="px-4 py-3 font-medium text-fg">
                    {pr.display_name || "Sin nombre"}
                  </td>
                  <td className="px-4 py-3 uppercase text-fg-muted">{pr.locale || "es"}</td>
                  <td className="px-4 py-3 text-fg-muted">
                    {pr.marketing_opt_in ? "Sí" : "No"}
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{formatDateTime(pr.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
