import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/format";

export const PAGE_SIZE = 20;

export function pageRange(page: number, size = PAGE_SIZE) {
  const from = (Math.max(1, page) - 1) * size;
  return { from, to: from + size - 1 };
}

export function Pagination({
  page, total, basePath, params, size = PAGE_SIZE,
}: {
  page: number; total: number; basePath: string; params: Record<string, string | undefined>; size?: number;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "pagina") sp.set(k, v);
    if (p > 1) sp.set("pagina", String(p));
    const q = sp.toString();
    return q ? `${basePath}?${q}` : basePath;
  };
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:flex-row">
      <p className="text-muted-foreground">
        Exibindo <strong className="text-foreground">{formatNumber(from)}–{formatNumber(to)}</strong> de{" "}
        <strong className="text-foreground">{formatNumber(total)}</strong> registros
      </p>
      <div className="flex items-center gap-2">
        <Link
          aria-disabled={page <= 1}
          href={href(page - 1)}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), page <= 1 && "pointer-events-none opacity-50")}
        >
          <ChevronLeft /> Anterior
        </Link>
        <span className="text-muted-foreground">Página {page} de {pages}</span>
        <Link
          aria-disabled={page >= pages}
          href={href(page + 1)}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), page >= pages && "pointer-events-none opacity-50")}
        >
          Próxima <ChevronRight />
        </Link>
      </div>
    </div>
  );
}
