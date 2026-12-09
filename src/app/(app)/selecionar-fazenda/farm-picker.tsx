"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Building2, Layers, ArrowRight } from "lucide-react";
import { setActiveFarmAction } from "../actions";
import { cn } from "@/lib/utils";

export function FarmPicker({
  farms, activeFarmId,
}: {
  farms: { id: string; code: string; name: string; active: boolean; roleName: string }[];
  activeFarmId: string | null;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const choose = (id: string | null) =>
    start(async () => {
      const r = await setActiveFarmAction(id);
      if (!r.ok) return void toast.error(r.message);
      router.push("/dashboard");
    });
  const card = "group flex w-full items-center gap-4 rounded-xl border bg-card p-4 text-left shadow-xs transition hover:border-primary/50 hover:shadow-md cursor-pointer disabled:opacity-60";
  return (
    <div className="grid gap-3">
      {farms.length > 1 && (
        <button disabled={pending} onClick={() => choose(null)} className={cn(card, !activeFarmId && "border-primary/60 ring-1 ring-primary/30")}>
          <div className="flex size-11 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><Layers className="size-5" /></div>
          <div className="flex-1">
            <p className="font-semibold">Todas as fazendas (visão consolidada)</p>
            <p className="text-sm text-muted-foreground">Indicadores e listas somando as {farms.length} fazendas autorizadas</p>
          </div>
          <ArrowRight className="size-5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </button>
      )}
      {farms.map((f) => (
        <button key={f.id} disabled={pending} onClick={() => choose(f.id)} className={cn(card, activeFarmId === f.id && "border-primary/60 ring-1 ring-primary/30")}>
          <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><Building2 className="size-5" /></div>
          <div className="flex-1">
            <p className="font-semibold">{f.name} {!f.active && <span className="text-xs font-normal text-destructive">(inativa)</span>}</p>
            <p className="text-sm text-muted-foreground">Código {f.code} · Seu perfil: {f.roleName}</p>
          </div>
          <ArrowRight className="size-5 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </button>
      ))}
    </div>
  );
}
