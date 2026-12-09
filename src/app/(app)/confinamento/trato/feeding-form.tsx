"use client";
import * as React from "react";
import { FormShell, Field, SubmitButton, FormGrid } from "@/components/app/form";
import { Input, NativeSelect } from "@/components/ui/input";
import { registerFeedingAction } from "../actions";
import { todayISO, formatNumber } from "@/lib/format";

type Lot = { id: string; code: string; diet_id: string | null; active_heads: number; start_date: string; farm_name: string };

export function FeedingForm({ lots, diets, initialLot }: { lots: Lot[]; diets: { id: string; name: string }[]; initialLot?: string }) {
  const [lotId, setLotId] = React.useState(initialLot ?? (lots.length === 1 ? lots[0].id : ""));
  const [rid, setRid] = React.useState(() => crypto.randomUUID());
  const [qty, setQty] = React.useState("");
  const lot = lots.find((l) => l.id === lotId);
  const perHead = lot && qty ? Number(qty.replace(/\./g, "").replace(",", ".")) / lot.active_heads : null;
  return (
    <FormShell action={registerFeedingAction} onSuccess={() => { setRid(crypto.randomUUID()); setQty(""); }}>
      <input type="hidden" name="client_request_id" value={rid} />
      <FormGrid cols={3}>
        <Field label="Lote de confinamento" name="feedlot_lot_id" required>
          <NativeSelect value={lotId} onChange={(e) => setLotId(e.target.value)}>
            <option value="">Selecione</option>
            {lots.map((l) => <option key={l.id} value={l.id}>{l.code} · {l.farm_name} · {formatNumber(l.active_heads)} cab.</option>)}
          </NativeSelect>
        </Field>
        <Field label="Dieta" name="diet_id" required>
          <NativeSelect key={lotId} defaultValue={lot?.diet_id ?? ""}>
            <option value="">Selecione</option>
            {diets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Data" name="feeding_date" required><Input type="date" defaultValue={todayISO()} min={lot?.start_date} max={todayISO()} /></Field>
        <Field label="Nº do trato no dia" name="meal_number" hint="1º, 2º, 3º trato..."><NativeSelect defaultValue="1">{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}º trato</option>)}</NativeSelect></Field>
        <Field label="Quantidade fornecida (kg)" name="quantity_kg" required hint={perHead && Number.isFinite(perHead) ? `≈ ${formatNumber(perHead, 1, 2)} kg por cabeça` : "Matéria natural"}>
          <Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} className="text-lg font-semibold" />
        </Field>
        <Field label="Sobra de cocho (kg)" name="leftover_kg" hint="Opcional"><Input inputMode="decimal" /></Field>
      </FormGrid>
      <Field label="Observação" name="notes"><Input /></Field>
      <div className="flex justify-end"><SubmitButton size="lg">Registrar trato</SubmitButton></div>
    </FormShell>
  );
}
