import { cn } from "@/lib/utils";

/** Logotipo provisório: folha estilizada dentro de um círculo 360°. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="96 17" strokeLinecap="round" opacity="0.9" />
      <path d="M13 26c0-8 5-13 14-14-1 9-6 14-14 14z" fill="currentColor" />
      <path d="M13 26l8-8" stroke="var(--sidebar, #1d3b2c)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LogoMark className="text-sidebar-primary" />
      {!collapsed && (
        <div className="leading-tight">
          <p className="text-[15px] font-bold tracking-tight text-white">AgroGestão <span className="text-sidebar-primary">360</span></p>
          <p className="text-[10px] uppercase tracking-[0.14em] text-sidebar-muted">Gestão pecuária</p>
        </div>
      )}
    </div>
  );
}
