"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronsLeft, ChevronsRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { NAV, type NavItem } from "./nav";
import type { Permission } from "@/lib/auth/permissions";

function isActive(pathname: string, href?: string) {
  return !!href && (pathname === href || pathname.startsWith(href + "/"));
}

function filterNav(items: NavItem[], perms: Set<Permission>): NavItem[] {
  return items
    .filter((i) => !i.permission || perms.has(i.permission))
    .map((i) => (i.children ? { ...i, children: filterNav(i.children, perms) } : i))
    .filter((i) => !i.children || i.children.length > 0);
}

function SidebarNav({ items, collapsed, onNavigate }: { items: NavItem[]; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((i) => [i.label, !!i.children?.some((c) => isActive(pathname, c.href))])),
  );
  return (
    <nav className="flex flex-col gap-0.5 px-2" aria-label="Menu principal">
      {items.map((item) => {
        const Icon = item.icon;
        if (!item.children) {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.label}
              href={item.href!}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "bg-sidebar-accent text-white" : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-white",
                collapsed && "justify-center px-2",
              )}
            >
              {Icon && <Icon className={cn("size-[18px] shrink-0", active && "text-sidebar-primary")} />}
              {!collapsed && item.label}
            </Link>
          );
        }
        const groupActive = item.children.some((c) => isActive(pathname, c.href));
        if (collapsed) {
          return (
            <Link
              key={item.label}
              href={item.children[0].href!}
              title={item.label}
              className={cn("flex justify-center rounded-md px-2 py-2.5", groupActive ? "bg-sidebar-accent text-white" : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60")}
            >
              {Icon && <Icon className={cn("size-[18px]", groupActive && "text-sidebar-primary")} />}
            </Link>
          );
        }
        const isOpen = open[item.label];
        return (
          <div key={item.label}>
            <button
              type="button"
              onClick={() => setOpen((s) => ({ ...s, [item.label]: !s[item.label] }))}
              className={cn(
                "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                groupActive ? "text-white" : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-white",
              )}
              aria-expanded={isOpen}
            >
              {Icon && <Icon className={cn("size-[18px] shrink-0", groupActive && "text-sidebar-primary")} />}
              <span className="flex-1 text-left">{item.label}</span>
              <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && (
              <div className="ml-[22px] mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-accent pl-3">
                {item.children.map((c) => {
                  const active = isActive(pathname, c.href);
                  return (
                    <Link
                      key={c.href}
                      href={c.href!}
                      onClick={onNavigate}
                      className={cn(
                        "rounded-md px-3 py-1.5 text-[13px] transition-colors",
                        active ? "bg-sidebar-accent font-medium text-white" : "text-sidebar-muted hover:text-white",
                      )}
                    >
                      {c.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

const SIDEBAR_KEY = "ag360.sidebar";
const SIDEBAR_EVENT = "ag360-sidebar";
function subscribeSidebar(cb: () => void) {
  window.addEventListener(SIDEBAR_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(SIDEBAR_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function readSidebar() {
  return localStorage.getItem(SIDEBAR_KEY) === "1";
}

export function AppShell({
  permissions, header, children, demoBanner,
}: {
  permissions: Permission[]; header: React.ReactNode; children: React.ReactNode; demoBanner?: boolean;
}) {
  const collapsed = React.useSyncExternalStore(subscribeSidebar, readSidebar, () => false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const items = React.useMemo(() => filterNav(NAV, new Set(permissions)), [permissions]);

  const toggle = () => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "0" : "1");
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar desktop */}
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col bg-sidebar transition-[width] duration-200 lg:flex", collapsed ? "w-[72px]" : "w-64")}>
        <div className={cn("flex h-16 items-center border-b border-sidebar-accent px-4", collapsed && "justify-center px-2")}>
          <Link href="/dashboard"><Logo collapsed={collapsed} /></Link>
        </div>
        <div className="flex-1 overflow-y-auto py-4">
          <SidebarNav items={items} collapsed={collapsed} />
        </div>
        <button
          type="button"
          onClick={toggle}
          className="flex items-center gap-2 border-t border-sidebar-accent px-5 py-3 text-xs text-sidebar-muted hover:text-white cursor-pointer"
          aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
        >
          {collapsed ? <ChevronsRight className="mx-auto size-4" /> : <><ChevronsLeft className="size-4" /> Recolher menu</>}
        </button>
      </aside>

      {/* Sidebar mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-72 flex-col bg-sidebar shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-sidebar-accent px-4">
              <Logo />
              <button onClick={() => setMobileOpen(false)} className="text-sidebar-foreground" aria-label="Fechar menu"><X className="size-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
              <SidebarNav items={items} collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </div>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {demoBanner && (
          <div className="bg-[oklch(0.93_0.07_90)] px-4 py-1.5 text-center text-xs font-medium text-[oklch(0.38_0.09_70)]">
            Ambiente de demonstração — todos os dados exibidos são fictícios.
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <button className="rounded-md p-2 hover:bg-muted lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <Menu className="size-5" />
          </button>
          {header}
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
