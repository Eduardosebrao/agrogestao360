"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Check, ChevronsUpDown, Layers } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { setActiveFarmAction } from "@/app/(app)/actions";
import { cn } from "@/lib/utils";

export function FarmSwitcher({
  farms, activeFarmId,
}: {
  farms: { id: string; code: string; name: string; active: boolean }[];
  activeFarmId: string | null;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const active = farms.find((f) => f.id === activeFarmId);
  const select = (id: string | null) =>
    start(async () => {
      const r = await setActiveFarmAction(id);
      if (!r.ok) toast.error(r.message);
      else {
        toast.success(id ? `Fazenda ativa: ${farms.find((f) => f.id === id)?.name}` : "Visão consolidada de todas as fazendas");
        router.refresh();
      }
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex min-w-0 max-w-[280px] items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-left shadow-xs hover:bg-muted cursor-pointer",
          pending && "opacity-60",
        )}
        aria-label="Selecionar fazenda"
      >
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          {active ? <Building2 className="size-4" /> : <Layers className="size-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Fazenda ativa</p>
          <p className="truncate text-sm font-semibold">{active ? active.name : "Todas (consolidado)"}</p>
        </div>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Selecione a fazenda</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => select(null)}>
          <Layers /> <span className="flex-1">Todas as fazendas (consolidado)</span>
          {!activeFarmId && <Check className="text-primary" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {farms.map((f) => (
          <DropdownMenuItem key={f.id} onSelect={() => select(f.id)}>
            <Building2 />
            <span className="flex-1 truncate">
              {f.name} <span className="text-xs text-muted-foreground">· {f.code}</span>
              {!f.active && <span className="ml-1 text-xs text-destructive">(inativa)</span>}
            </span>
            {activeFarmId === f.id && <Check className="text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
