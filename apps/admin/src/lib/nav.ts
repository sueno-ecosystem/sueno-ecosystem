import type { AdminRole } from "@/lib/auth";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "layout-dashboard"
    | "video"
    | "layers"
    | "tag"
    | "package"
    | "boxes"
    | "handshake"
    | "users"
    | "mouse-pointer-click"
    | "trending-up"
    | "credit-card"
    | "ticket"
    | "shield"
    | "sliders"
    | "history"
    | "bar-chart-3"
    | "activity"
    | "mic"
    | "file-text";
  ownerOnly?: boolean;
  matchPrefixes?: string[];
}

export interface NavGroup {
  label: string;
  ownerOnly?: boolean;
  items: NavItem[];
}

/**
 * 5 clean sections for editors:
 * Inicio · Contenido · Tienda (Productos, Pedidos) · Personas · Ajustes.
 * Technical / owner-only tools (Health, Validation, Clicks, Audit, Bundles,
 * Partners, Revenue) live under Ajustes → Avanzado.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Inicio",
    items: [
      { label: "Inicio", href: "/", icon: "layout-dashboard" },
      {
        label: "Analítica",
        href: "/analytics",
        icon: "bar-chart-3",
        matchPrefixes: ["/analytics", "/validation"],
      },
    ],
  },
  {
    label: "Contenido",
    items: [
      {
        label: "Contenido",
        href: "/posts",
        icon: "layers",
        matchPrefixes: [
          "/posts",
          "/newsletter",
          "/testimonials",
          "/videos",
          "/podcast",
          "/comments",
          "/pages",
          "/topics",
        ],
      },
    ],
  },
  {
    label: "Tienda",
    items: [
      {
        label: "Productos",
        href: "/products",
        icon: "package",
        matchPrefixes: ["/products", "/partner-products", "/bundles"],
      },
      { label: "Inventario", href: "/inventory", icon: "boxes" },
      { label: "Pedidos", href: "/orders", icon: "ticket" },
      {
        label: "Ingresos",
        href: "/revenue",
        icon: "trending-up",
        ownerOnly: true,
        matchPrefixes: ["/revenue"],
      },
    ],
  },
  {
    label: "Personas",
    items: [
      {
        label: "Cuentas y espera",
        href: "/people",
        icon: "users",
        matchPrefixes: ["/people", "/waitlist"],
      },
    ],
  },
  {
    label: "Ajustes",
    items: [
      { label: "Plantillas", href: "/settings/templates", icon: "file-text" },
      {
        label: "Equipo y aliados",
        href: "/settings/team",
        icon: "shield",
        matchPrefixes: ["/settings/team", "/partners"],
      },
      { label: "Membresía", href: "/settings/general", icon: "sliders", ownerOnly: true },
      {
        label: "Avanzado",
        href: "/settings/advanced",
        icon: "activity",
        ownerOnly: true,
        matchPrefixes: [
          "/settings/advanced",
          "/settings/audit",
          "/health",
          "/validation",
          "/clicks",
          "/bundles",
          "/partners",
          "/partner-products",
        ],
      },
    ],
  },
];

export function visibleNavGroups(role: AdminRole): NavGroup[] {
  const isOwner = role === "owner";
  return NAV_GROUPS.filter((g) => !g.ownerOnly || isOwner).map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.ownerOnly || isOwner),
  }));
}

const PATH_LABELS: Array<{ prefix: string; group: string; label: string; href: string }> = [
  { prefix: "/analytics", group: "Inicio", label: "Analítica", href: "/analytics" },
  { prefix: "/posts", group: "Contenido", label: "Publicaciones", href: "/posts" },
  { prefix: "/newsletter", group: "Contenido", label: "Newsletter", href: "/newsletter" },
  { prefix: "/testimonials", group: "Contenido", label: "Testimonios", href: "/testimonials" },
  { prefix: "/videos", group: "Contenido", label: "Biblioteca", href: "/videos" },
  { prefix: "/podcast", group: "Contenido", label: "Podcast", href: "/podcast" },
  { prefix: "/comments", group: "Contenido", label: "Comentarios", href: "/comments" },
  { prefix: "/pages", group: "Contenido", label: "Páginas del sitio", href: "/pages" },
  { prefix: "/topics", group: "Contenido", label: "Temas", href: "/topics" },
  { prefix: "/products", group: "Tienda", label: "Productos", href: "/products" },
  { prefix: "/inventory", group: "Tienda", label: "Inventario", href: "/inventory" },
  { prefix: "/orders", group: "Tienda", label: "Pedidos", href: "/orders" },
  { prefix: "/revenue", group: "Tienda", label: "Ingresos", href: "/revenue" },
  { prefix: "/people", group: "Personas", label: "Cuentas y espera", href: "/people" },
  { prefix: "/waitlist", group: "Personas", label: "Lista de espera", href: "/people" },
  { prefix: "/settings/templates", group: "Ajustes", label: "Plantillas de correo", href: "/settings/templates" },
  { prefix: "/settings/team", group: "Ajustes", label: "Equipo y aliados", href: "/settings/team" },
  { prefix: "/settings/general", group: "Ajustes", label: "Membresía", href: "/settings/general" },
  { prefix: "/settings/advanced", group: "Ajustes", label: "Avanzado", href: "/settings/advanced" },
  { prefix: "/settings/audit", group: "Ajustes", label: "Auditoría", href: "/settings/audit" },
  { prefix: "/health", group: "Ajustes", label: "Estado del sistema", href: "/health" },
  { prefix: "/validation", group: "Ajustes", label: "Validación", href: "/validation" },
  { prefix: "/clicks", group: "Ajustes", label: "Clics salientes", href: "/clicks" },
  { prefix: "/bundles", group: "Ajustes", label: "Paquetes", href: "/bundles" },
  { prefix: "/partners", group: "Ajustes", label: "Aliados", href: "/partners" },
  { prefix: "/partner-products", group: "Ajustes", label: "Productos de aliados", href: "/partner-products" },
];

export function breadcrumbsForPath(pathname: string): { label: string; href: string }[] {
  if (pathname === "/") return [{ label: "Inicio", href: "/" }];
  for (const entry of PATH_LABELS) {
    if (pathname === entry.prefix || pathname.startsWith(entry.prefix + "/")) {
      return [
        { label: entry.group, href: entry.href },
        { label: entry.label, href: entry.href },
      ];
    }
  }
  return [{ label: "Galene", href: "/" }];
}
