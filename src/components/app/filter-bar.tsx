import Link from "next/link";
import { Search, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

/** Barra de filtros via GET (searchParams) — funciona sem JavaScript e é compartilhável por URL. */
export function FilterBar({ children, basePath, hasFilters }: { children: React.ReactNode; basePath: string; hasFilters?: boolean }) {
  return (
    <form method="get" action={basePath} className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:flex-wrap sm:items-end">
      {children}
      <div className="flex gap-2">
        <Button type="submit" variant="secondary"><Search /> Filtrar</Button>
        {hasFilters && (
          <Link href={basePath} className={buttonVariants({ variant: "ghost" })}><X /> Limpar</Link>
        )}
      </div>
    </form>
  );
}

export function FilterField({ label, children, className = "sm:w-48" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 text-xs font-medium text-muted-foreground ${className}`}>
      {label}
      {children}
    </label>
  );
}
