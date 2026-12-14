"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowLeftRight, LogOut, Scale, Syringe, Bug, X, Trash2, Users } from "lucide-react";
import { ConfirmAction } from "@/components/app/confirm-action";
import { deleteRecordsAction } from "@/app/(app)/exclusao-actions";
import { Checkbox } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * EXT-02: seleção de animais na listagem para operações em lote. As ações abrem
 * os formulários já existentes (movimentação, pesagem, sanidade, saída) com os
 * animais pré-selecionados; as regras continuam nas funções do banco.
 */
type Selection = { selected: Map<string, string>; toggle: (id: string, farmId: string) => void; set: (items: { id: string; farmId: string }[], on: boolean) => void; clear: () => void };
const Ctx = React.createContext<Selection | null>(null);

function useSelection() {
  const ctx = React.useContext(Ctx);
  if (!ctx) throw new Error("useSelection fora de SelectionProvider");
  return ctx;
}

export function SelectionProvider({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = React.useState<Map<string, string>>(new Map());
  const value = React.useMemo<Selection>(() => ({
    selected,
    toggle: (id, farmId) => setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id); else next.set(id, farmId);
      return next;
    }),
    set: (items, on) => setSelected((prev) => {
      const next = new Map(prev);
      items.forEach((i) => (on ? next.set(i.id, i.farmId) : next.delete(i.id)));
      return next;
    }),
    clear: () => setSelected(new Map()),
  }), [selected]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function RowCheck({ id, farmId, label }: { id: string; farmId: string; label: string }) {
  const { selected, toggle } = useSelection();
  return <Checkbox checked={selected.has(id)} onChange={() => toggle(id, farmId)} aria-label={`Selecionar ${label}`} />;
}

export function PageCheck({ items }: { items: { id: string; farmId: string }[] }) {
  const { selected, set } = useSelection();
  const all = items.length > 0 && items.every((i) => selected.has(i.id));
  return <Checkbox checked={all} onChange={() => set(items, !all)} aria-label="Selecionar todos os animais da página" />;
}

export interface BulkPermissions { move: boolean; weigh: boolean; health: boolean; exit: boolean; remove: boolean; owners: boolean }

export function BulkBar({ perms }: { perms: BulkPermissions }) {
  const { selected, clear } = useSelection();
  if (!selected.size) return null;
  const farms = new Set(selected.values());
  const mixed = farms.size > 1;
  const ids = [...selected.keys()].join(",");
  const actions = [
    perms.move && { href: `/pecuaria/movimentacoes/nova?animais=${ids}`, label: "Trocar de lote", icon: ArrowLeftRight },
    perms.weigh && { href: `/pesagens/lote?animais=${ids}`, label: "Pesar", icon: Scale },
    perms.health && { href: `/sanidade/vacinacao/nova?animais=${ids}`, label: "Vacinar", icon: Syringe },
    perms.health && { href: `/sanidade/vermifugacao/nova?animais=${ids}`, label: "Vermifugar", icon: Bug },
    perms.exit && { href: `/pecuaria/saidas/nova?animais=${ids}`, label: "Registrar saída", icon: LogOut },
    perms.owners && { href: `/pecuaria/animais/socios?animais=${ids}`, label: "Definir sócios", icon: Users },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Scale }[];
  return (
    <div role="region" aria-label="Ações em lote"
      className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center gap-2 rounded-xl border bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
      <span className="mr-2 text-sm font-semibold">{selected.size} animal(is) selecionado(s)</span>
      {mixed ? (
        <span className="text-sm text-destructive">Selecione animais de uma única fazenda para usar as ações em lote.</span>
      ) : actions.map((a) => (
        <Link key={a.label} href={a.href} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          <a.icon /> {a.label}
        </Link>
      ))}
      {!mixed && perms.remove && (
        <ConfirmAction variant="outline" size="sm" confirmVariant="destructive" confirmLabel="Excluir animais"
          title={`Excluir ${selected.size} animal(is)?`}
          description="Use para apagar animais cadastrados por engano ou de teste. Pesagens, vacinações, movimentações e demais históricos desses animais também deixam de aparecer. Para venda ou morte, use Registrar saída. Os registros ficam guardados na auditoria."
          onConfirm={async () => { const r = await deleteRecordsAction("animal", [...selected.keys()]); if (r.ok) clear(); return r; }}>
          <Trash2 className="text-destructive" /> Excluir
        </ConfirmAction>
      )}
      <Button variant="ghost" size="sm" className="ml-auto" onClick={clear}><X /> Limpar seleção</Button>
    </div>
  );
}
