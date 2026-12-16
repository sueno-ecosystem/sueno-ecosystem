"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Boxes,
  ChevronRight,
  CreditCard,
  FileText,
  Handshake,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Monitor,
  Moon,
  MousePointerClick,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Tag,
  Ticket,
  TrendingUp,
  Users,
  Video,
  X,
} from "lucide-react";
import type { AdminRole } from "@/lib/auth";
import { breadcrumbsForPath, visibleNavGroups, type NavItem } from "@/lib/nav";
import { createClient } from "@/lib/supabase/client";
import { CommandPalette } from "@/components/CommandPalette";
import { AI_CHAT_STORAGE_KEY, AdminAiSideChat } from "@/components/ai/AdminAiSideChat";
import { GaleneRingIntro } from "@/components/GaleneRingIntro";
import { useTheme } from "@/components/ThemeProvider";

const ICONS: Record<NavItem["icon"], React.ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  video: Video,
  layers: Layers,
  tag: Tag,
  package: Package,
  boxes: Boxes,
  handshake: Handshake,
  users: Users,
  "mouse-pointer-click": MousePointerClick,
  "trending-up": TrendingUp,
  "credit-card": CreditCard,
  ticket: Ticket,
  shield: Shield,
  sliders: Sliders,
  history: History,
  "bar-chart-3": BarChart3,
  activity: Activity,
  mic: Mic,
  "file-text": FileText,
};

export function AdminShell({
  email,
  role,
  children,
}: {
  email: string | null;
  role: AdminRole;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, cycle } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const canUseAi = role === "owner" || role === "editor";

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);

  const groups = visibleNavGroups(role);
  const crumbs = breadcrumbsForPath(pathname);
  const currentSection = crumbs[crumbs.length - 1]?.label ?? "Galene";

  // Close drawer on route change
  useEffect(() => {
    if (!drawerOpen) return;
    queueMicrotask(() => setDrawerOpen(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Cmd/Ctrl + J toggles Galene AI Side Chat
  useEffect(() => {
    if (!canUseAi) return;
    function onAiShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setAiChatOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onAiShortcut);
    return () => window.removeEventListener("keydown", onAiShortcut);
  }, [canUseAi]);

  // Focus trap, Esc close, and body scroll lock while mobile drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const drawerEl = drawerRef.current;
    const focusables = drawerEl?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    focusables?.[0]?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setDrawerOpen(false);
        hamburgerRef.current?.focus();
        return;
      }
      if (e.key === "Tab" && drawerEl) {
        const list = Array.from(
          drawerEl.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (list.length === 0) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  async function signOut() {
    try {
      sessionStorage.removeItem(AI_CHAT_STORAGE_KEY);
    } catch {
      // Ignore storage failures during logout
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  function renderNavList(isMobileDrawer: boolean) {
    return (
      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
        {groups.map((group) => (
          <div key={group.label}>
            {(!collapsed || isMobileDrawer) && (
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8E96B0]">
                {group.label}
              </p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : item.matchPrefixes
                      ? item.matchPrefixes.some(
                          (p) => pathname === p || pathname.startsWith(p + "/")
                        )
                      : pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={isMobileDrawer ? () => setDrawerOpen(false) : undefined}
                      title={!isMobileDrawer && collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 transition-colors ${
                        isMobileDrawer ? "min-h-[44px] py-2 text-base" : "py-2 text-sm"
                      } ${
                        active
                          ? "bg-[#232949] font-medium text-[#F6F1E9] ring-1 ring-inset ring-[#E9CD92]/25"
                          : "text-[#C4CBD9] hover:bg-white/5 hover:text-[#F6F1E9]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? "text-[#E9CD92]" : "text-[#8E96B0]"}`}
                      />
                      {(!collapsed || isMobileDrawer) && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen bg-bg text-fg">
      {/* Desktop Left Sidebar (>= 1024px) — Full Galene Midnight */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#252B4A] bg-[#161A31] text-[#F6F1E9] transition-[width] duration-150 lg:flex ${
          collapsed ? "w-14" : "w-56"
        }`}
      >
        <div className="border-b border-[#252B4A] bg-[#161A31] text-[#F6F1E9]">
          <div className="flex h-14 items-center justify-between gap-2 px-3">
            {!collapsed ? (
              <Link
                href="/"
                className="flex min-w-0 items-center gap-2.5"
                aria-label="Galene Inicio"
              >
                <GaleneRingIntro maxWidth={44} compact priority className="shrink-0" />
                <span className="truncate text-[11px] font-semibold tracking-[0.26em] text-[#F6F1E9]">
                  GALENE
                </span>
              </Link>
            ) : (
              <Link href="/" aria-label="Galene Inicio" className="mx-auto">
                <GaleneRingIntro maxWidth={28} compact priority />
              </Link>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="shrink-0 rounded-md p-1.5 text-[#C9CFD6] hover:bg-white/10 hover:text-white"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {renderNavList(false)}

        <div className="border-t border-[#252B4A] p-3">
          {!collapsed ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#F6F1E9]">{email ?? "Admin"}</p>
                <p className="text-[10px] uppercase tracking-wider text-[#E9CD92]/80">{role}</p>
              </div>
              <button
                type="button"
                onClick={signOut}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="rounded-md p-1.5 text-[#C4CBD9] hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="flex w-full justify-center rounded-md p-1.5 text-[#C4CBD9] hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Slide-in Drawer (< 1024px) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => {
              setDrawerOpen(false);
              hamburgerRef.current?.focus();
            }}
          />
          <div
            ref={drawerRef}
            className="safe-top safe-bottom relative z-10 flex h-full w-[min(84vw,300px)] flex-col border-r border-[#252B4A] bg-[#161A31] text-[#F6F1E9] shadow-xl"
          >
            <div className="flex h-14 items-center justify-between border-b border-[#252B4A] bg-[#161A31] px-4 text-[#F6F1E9]">
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-2.5"
              >
                <GaleneRingIntro maxWidth={46} compact priority className="shrink-0" />
                <span className="text-xs font-semibold tracking-[0.26em] text-[#F6F1E9]">
                  GALENE
                </span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  hamburgerRef.current?.focus();
                }}
                aria-label="Close navigation"
                className="flex h-11 w-11 items-center justify-center rounded-md text-[#C9CFD6] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderNavList(true)}

            <div className="border-t border-[#252B4A] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#F6F1E9]">{email ?? "Admin"}</p>
                  <p className="text-[11px] uppercase tracking-wider text-[#E9CD92]/80">{role}</p>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Cerrar sesión"
                  className="flex h-11 w-11 items-center justify-center rounded-md text-[#C4CBD9] hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-top sticky top-0 z-20 flex min-h-14 items-center justify-between gap-2 border-b border-border bg-bg/95 px-3 backdrop-blur-sm sm:px-5 lg:static lg:min-h-12">
          <div className="flex min-w-0 items-center gap-2">
            <button
              ref={hamburgerRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-bg-muted hover:text-fg lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile/tablet current section label */}
            <span className="truncate text-sm font-semibold text-fg lg:hidden">
              {currentSection}
            </span>

            {/* Desktop breadcrumb */}
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm lg:flex">
              {crumbs.map((c, idx) => (
                <span key={`${c.href}-${idx}`} className="flex items-center gap-1.5">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-fg-muted" />}
                  {idx === crumbs.length - 1 ? (
                    <span className="font-medium text-fg">{c.label}</span>
                  ) : (
                    <Link href={c.href} className="text-fg-muted hover:text-fg">
                      {c.label}
                    </Link>
                  )}
                </span>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {canUseAi && (
              <button
                type="button"
                onClick={() => setAiChatOpen((v) => !v)}
                aria-label="Asistente Galene"
                aria-expanded={aiChatOpen}
                className={`flex h-11 items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition sm:h-8 ${
                  aiChatOpen
                    ? "border-[#B8893E] bg-[#161A31] text-[#E9CD92]"
                    : "border-[#D8C5A0] bg-[#FBF8F3] text-[#1F2340] hover:border-[#B8893E]"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#B8893E]" />
                <span className="hidden sm:inline">Asistente</span>
                <kbd className="hidden rounded border border-current/25 px-1 font-mono text-[10px] opacity-75 md:inline">
                  ⌘J
                </kbd>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search"
              className="flex h-11 w-11 items-center justify-center gap-2 rounded-md border border-border bg-bg-subtle text-xs text-fg-muted hover:bg-bg-muted hover:text-fg sm:h-8 sm:w-auto sm:px-2.5"
            >
              <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Search…</span>
              <kbd className="hidden rounded border border-border px-1 font-mono text-[10px] sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={cycle}
              title={`Theme: ${mode}`}
              aria-label={`Theme: ${mode}`}
              className="flex h-11 w-11 items-center justify-center gap-1.5 rounded-md border border-border bg-bg-subtle text-xs text-fg-muted hover:bg-bg-muted hover:text-fg sm:h-8 sm:w-auto sm:px-2.5"
            >
              {mode === "light" && <Sun className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
              {mode === "dark" && <Moon className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
              {mode === "system" && <Monitor className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}
              <span className="hidden capitalize sm:inline">{mode}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-5 md:pb-6 lg:p-6">
          {children}
        </main>
      </div>

      <AdminAiSideChat
        open={aiChatOpen}
        onClose={() => setAiChatOpen(false)}
        pathname={pathname}
        role={role}
      />

      <CommandPalette role={role} open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}
