"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { sumShares, type ShareRowDraft } from "@/lib/owners";
import { parseDecimal } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface OwnerOption { id: string; name: string; active: boolean }

/**
 * EXT-05: editor de participações (sócio + %), com total ao vivo. Envia as
 * linhas no campo oculto "shares" (JSON); a validação final é do servidor/banco.
 */
export function SharesEditor({
  owners, initial, disabled,
}: {
  owners: OwnerOption[];
  initial: { owner_id: string; share_pct: number }[];
  disabled?: boolean;
}) {
  const [rows, setRows] = React.useState<ShareRowDraft[]>(() =>
    initial.length
      ? initial.map((s) => ({ owner_id: s.owner_id, share_pct: String(s.share_pct).replace(".", ",") }))
      : [{ owner_id: "", share_pct: "100" }],
  );
  const total = sumShares(rows.map((r) => parseDecimal(r.share_pct)));
  const filled = rows.some((r) => r.owner_id || r.share_pct.trim());
  const ok = !filled || total === 100;
  const update = (i: number, patch: Partial<ShareRowDraft>) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const remaining = Math.max(0, sumShares([100, -total]));
  const usable = owners.filter((o) => o.active || rows.some((r) => r.owner_id === o.id));

  return (
    <div className="space-y-3">
      <input type="hidden" name="shares" value={JSON.stringify(rows)} />
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-2">
          <NativeSelect aria-label={`Sócio ${i + 1}`} value={r.owner_id} disabled={disabled} className="flex-1"
            onChange={(e) => update(i, { owner_id: e.target.value })}>
            <option value="">Selecione o sócio...</option>
            {usable.map((o) => (
              <option key={o.id} value={o.id} disabled={rows.some((x, j) => j !== i && x.owner_id === o.id)}>
                {o.name}{o.active ? "" : " (inativo)"}
              </option>
            ))}
          </NativeSelect>
          <div className="relative w-28">
            <Input aria-label={`Percentual do sócio ${i + 1}`} inputMode="decimal" value={r.share_pct} disabled={disabled} className="pr-7 text-right"
              onChange={(e) => update(i, { share_pct: e.target.value })} />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
          </div>
          <Button type="button" variant="ghost" size="sm" disabled={disabled} aria-label={`Remover sócio ${i + 1}`}
            onClick={() => setRows((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : [{ owner_id: "", share_pct: "" }]))}>
            <Trash2 className="text-muted-foreground" />
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" disabled={disabled}
          onClick={() => setRows((prev) => [...prev, { owner_id: "", share_pct: remaining ? String(remaining).replace(".", ",") : "" }])}>
          <Plus /> Adicionar sócio
        </Button>
        <span className={cn("text-sm font-medium", ok ? "text-muted-foreground" : "text-destructive")} aria-live="polite">
          Total: {total.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%{!ok && " — a soma deve ser 100%"}
        </span>
      </div>
      {!owners.length && <p className="text-sm text-muted-foreground">Nenhum sócio cadastrado ainda. Cadastre em Fazendas › Sócios.</p>}
    </div>
  );
}
