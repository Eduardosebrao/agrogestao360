"use client";
import * as React from "react";
import { Search } from "lucide-react";
import { Input, NativeSelect, Checkbox } from "@/components/ui/input";
import { formatKg } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface PickerAnimal {
  id: string;
  ear_tag: string;
  rfid?: string | null;
  farm_id: string;
  lot_id: string | null;
  lot_code?: string | null;
  category_name?: string | null;
  sex?: string | null;
  last_weight_kg?: number | null;
}

/**
 * Seleção de animais com busca por brinco/RFID e filtro por lote. Renderiza
 * inputs hidden "animal_ids" para envio no formulário.
 */
export function AnimalPicker({
  animals, lots, selected, onChange, initialLot, name = "animal_ids", single = false, renderExtra, maxHeight = 360,
}: {
  animals: PickerAnimal[];
  lots: { id: string; code: string; name?: string | null }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  initialLot?: string;
  name?: string;
  single?: boolean;
  renderExtra?: (a: PickerAnimal) => React.ReactNode;
  maxHeight?: number;
}) {
  const [q, setQ] = React.useState("");
  const [lot, setLot] = React.useState(initialLot ?? "");
  const term = q.trim().toUpperCase();
  const filtered = animals.filter(
    (a) => (!lot || (lot === "_none" ? !a.lot_id : a.lot_id === lot))
      && (!term || a.ear_tag.toUpperCase().includes(term) || (a.rfid ?? "").toUpperCase().includes(term)),
  );
  const shown = filtered.slice(0, 300);
  const sel = new Set(selected);
  const allShownSelected = shown.length > 0 && shown.every((a) => sel.has(a.id));
  const toggle = (id: string) => {
    if (single) return onChange(sel.has(id) ? [] : [id]);
    const next = new Set(sel);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange([...next]);
  };
  const toggleAll = () => {
    const next = new Set(sel);
    if (allShownSelected) shown.forEach((a) => next.delete(a.id)); else shown.forEach((a) => next.add(a.id));
    onChange([...next]);
  };

  return (
    <div className="rounded-lg border">
      {selected.map((id) => <input key={id} type="hidden" name={name} value={id} />)}
      <div className="flex flex-col gap-2 border-b bg-muted/40 p-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por brinco ou RFID" className="pl-9" />
        </div>
        <NativeSelect value={lot} onChange={(e) => setLot(e.target.value)} className="sm:w-56">
          <option value="">Todos os lotes</option>
          <option value="_none">Sem lote</option>
          {lots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}
        </NativeSelect>
      </div>
      <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground">
        {!single ? (
          <label className="flex items-center gap-2 cursor-pointer">
            <Checkbox checked={allShownSelected} onChange={toggleAll} /> Selecionar todos exibidos ({shown.length})
          </label>
        ) : <span>Selecione um animal</span>}
        <span className="font-medium text-foreground">{selected.length} selecionado(s)</span>
      </div>
      <div className="overflow-y-auto border-t" style={{ maxHeight }}>
        {shown.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">Nenhum animal encontrado com os filtros atuais.</p>
        ) : (
          <ul className="divide-y">
            {shown.map((a) => (
              <li key={a.id} className={cn("flex items-center gap-3 px-3 py-2 text-sm", sel.has(a.id) && "bg-secondary/60")}>
                <label className="flex flex-1 items-center gap-3 cursor-pointer min-w-0">
                  <Checkbox type={single ? "radio" : "checkbox"} checked={sel.has(a.id)} onChange={() => toggle(a.id)} />
                  <span className="w-24 shrink-0 font-semibold">{a.ear_tag}</span>
                  <span className="hidden w-28 truncate text-muted-foreground sm:block">{a.category_name}</span>
                  <span className="w-20 shrink-0 text-muted-foreground">{a.lot_code ?? "Sem lote"}</span>
                  <span className="hidden flex-1 text-right text-muted-foreground md:block">{formatKg(a.last_weight_kg)}</span>
                </label>
                {renderExtra && sel.has(a.id) && <div className="shrink-0">{renderExtra(a)}</div>}
              </li>
            ))}
          </ul>
        )}
        {filtered.length > shown.length && (
          <p className="border-t p-2 text-center text-xs text-muted-foreground">Exibindo 300 de {filtered.length}. Refine a busca.</p>
        )}
      </div>
    </div>
  );
}
