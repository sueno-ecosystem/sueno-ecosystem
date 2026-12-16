import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  BarChart3,
  Boxes,
  Handshake,
  History,
  MousePointerClick,
  TrendingUp,
} from "lucide-react";
import { getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ADVANCED_LINKS = [
  {
    title: "Estado del sistema (Health)",
    desc: "Revisa variables, buckets de video y conexiones técnicas.",
    href: "/health",
    icon: Activity,
  },
  {
    title: "Validación",
    desc: "Métricas de validación de demanda y conversión.",
    href: "/validation",
    icon: BarChart3,
  },
  {
    title: "Clics salientes",
    desc: "Registro de clics hacia aliados externos.",
    href: "/clicks",
    icon: MousePointerClick,
  },
  {
    title: "Historial de auditoría",
    desc: "Registro completo de cambios en base de datos.",
    href: "/settings/audit",
    icon: History,
  },
  {
    title: "Paquetes (Bundles)",
    desc: "Configuración técnica de recomendaciones por paquete.",
    href: "/bundles",
    icon: Boxes,
  },
  {
    title: "Aliados (Partners)",
    desc: "Gestión de marcas aliadas y enlaces externos.",
    href: "/partners",
    icon: Handshake,
  },
  {
    title: "Ingresos y preventas",
    desc: "Resumen financiero, membresías y reembolsos.",
    href: "/revenue",
    icon: TrendingUp,
  },
] as const;

export default async function AdvancedSettingsPage() {
  const session = await getAdminSession();
  if (session.status !== "ok" || session.role !== "owner") {
    redirect("/");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-fg">Ajustes avanzados</h1>
        <p className="text-sm text-fg-muted">
          Herramientas técnicas y vistas de propietario. Ocultas del menú principal para mantener el
          día a día simple.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ADVANCED_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="group flex flex-col justify-between rounded-xl border border-border bg-bg p-4 transition hover:border-accent hover:bg-bg-subtle"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-bg-subtle text-fg-muted group-hover:text-accent">
                  <Icon className="h-4 w-4" />
                </div>
                <p className="text-sm font-semibold text-fg group-hover:text-accent">
                  {item.title}
                </p>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-fg-muted">{item.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
