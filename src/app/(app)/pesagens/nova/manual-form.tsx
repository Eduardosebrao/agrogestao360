"use client";
import * as React from "react";
import { FormShell, Field, SubmitButton, FormGrid, useFieldError } from "@/components/app/form";
import { Input, NativeSelect } from "@/components/ui/input";
import { AnimalPicker, type PickerAnimal } from "@/components/app/animal-picker";
import { registerWeighingAction } from "../actions";
import { formatDate, formatKg, todayISO } from "@/lib/format";

function PickerError() {
  const e = useFieldError("animal_id");
  return e ? <p className="text-xs font-medium text-destructive">{e}</p> : null;
}

export function ManualWeighingForm({
  farms, animals, lots, initialAnimal,
}: {
  farms: { id: string; name: string }[];
  animals: (PickerAnimal & { last_weighing_at?: string | null })[];
  lots: { id: string; code: string; name: string | null; farm_id: string }[];
  initialAnimal?: string;
}) {
  const init = animals.find((a) => a.id === initialAnimal);
  const [farmId, setFarmId] = React.useState(init?.farm_id ?? (farms.length === 1 ? farms[0].id : ""));
  const [sel, setSel] = React.useState<string[]>(init ? [init.id] : []);
  const [requestId, setRequestId] = React.useState(() => crypto.randomUUID());
  const animal = animals.find((a) => a.id === sel[0]);
  return (
    <FormShell action={registerWeighingAction} resetOnSuccess onSuccess={() => { setSel([]); setRequestId(crypto.randomUUID()); }}>
      <input type="hidden" name="client_request_id" value={requestId} />
      <input type="hidden" name="animal_id" value={sel[0] ?? ""} />
      {farms.length > 1 && (
        <FormGrid cols={3}>
          <Field label="Fazenda" name="_farm" required>
            <NativeSelect value={farmId} onChange={(e) => { setFarmId(e.target.value); setSel([]); }}>
              <option value="">Selecione</option>
              {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
      )}
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Animal <span className="text-destructive">*</span></p>
        {farmId ? (
          <AnimalPicker single animals={animals.filter((a) => a.farm_id === farmId)} lots={lots.filter((l) => l.farm_id === farmId)} selected={sel} onChange={setSel} name="_picker" maxHeight={260} />
        ) : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Selecione a fazenda.</p>}
        <PickerError />
      </div>
      {animal && (
        <div className="rounded-lg bg-secondary/60 px-4 py-3 text-sm">
          Animal <strong>{animal.ear_tag}</strong> · {animal.category_name} · lote {animal.lot_code ?? "—"} · último peso{" "}
          <strong>{formatKg(animal.last_weight_kg)}</strong> {animal.last_weighing_at && <>em {formatDate(animal.last_weighing_at)}</>}
        </div>
      )}
      <FormGrid cols={3}>
        <Field label="Peso (kg)" name="weight_kg" required hint="Use vírgula para decimais. Ex.: 432,5">
          <Input inputMode="decimal" placeholder="0,0" className="text-lg font-semibold" />
        </Field>
        <Field label="Data da pesagem" name="weighed_on" required hint="Preenchida automaticamente com a data de hoje">
          <Input type="date" defaultValue={todayISO()} max={todayISO()} />
        </Field>
        <Field label="Observação" name="notes"><Input maxLength={300} /></Field>
      </FormGrid>
      <div className="flex justify-end border-t pt-4">
        <SubmitButton disabled={!sel.length} size="lg">Registrar pesagem</SubmitButton>
      </div>
    </FormShell>
  );
}
