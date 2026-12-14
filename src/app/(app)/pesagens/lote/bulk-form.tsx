"use client";
import * as React from "react";
import { FormShell, Field, SubmitButton, FormGrid } from "@/components/app/form";
import { Input, NativeSelect } from "@/components/ui/input";
import { AnimalPicker, type PickerAnimal } from "@/components/app/animal-picker";
import { registerBulkWeighingAction } from "../actions";
import { formatKg, todayISO } from "@/lib/format";

/** EXT-02: pesagem de vários animais de uma vez (ex.: lote passando no tronco). */
export function BulkWeighingForm({
  farms, animals, lots, initialFarm, initialAnimals = [],
}: {
  farms: { id: string; name: string }[]; animals: PickerAnimal[];
  lots: { id: string; code: string; name: string | null; farm_id: string }[];
  initialFarm?: string; initialAnimals?: string[];
}) {
  const [farmId, setFarmId] = React.useState(initialFarm ?? (farms.length === 1 ? farms[0].id : ""));
  const [selected, setSelected] = React.useState<string[]>(initialAnimals);
  const [requestId] = React.useState(() => crypto.randomUUID());
  return (
    <FormShell action={registerBulkWeighingAction}>
      <input type="hidden" name="client_request_id" value={requestId} />
      <FormGrid cols={3}>
        <Field label="Fazenda" name="_farm" required>
          <NativeSelect value={farmId} onChange={(e) => { setFarmId(e.target.value); setSelected([]); }}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Data da pesagem" name="weighed_on" required hint="A mesma data vale para todos os animais">
          <Input type="date" defaultValue={todayISO()} max={todayISO()} />
        </Field>
        <Field label="Observação" name="notes"><Input maxLength={300} placeholder="Ex.: pesagem de desmama" /></Field>
      </FormGrid>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Animais e pesos <span className="text-destructive">*</span>
          <span className="ml-2 font-normal text-muted-foreground">Selecione os animais e digite o peso de cada um. Animais sem peso são ignorados.</span></p>
        {farmId ? (
          <AnimalPicker animals={animals.filter((a) => a.farm_id === farmId)} lots={lots.filter((l) => l.farm_id === farmId)}
            selected={selected} onChange={setSelected} maxHeight={480}
            renderExtra={(a) => (
              <div className="flex items-center gap-1.5">
                <Input name={`weight_${a.id}`} inputMode="decimal" className="h-8 w-24 text-right" aria-label={`Peso ${a.ear_tag}`}
                  placeholder={a.last_weight_kg ? formatKg(a.last_weight_kg, 0).replace(" kg", "") : "0,0"} />
                <span className="text-xs text-muted-foreground">kg</span>
              </div>
            )} />
        ) : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Selecione a fazenda.</p>}
      </div>
      <div className="flex justify-end border-t pt-4">
        <SubmitButton disabled={!selected.length} size="lg">Registrar pesagens</SubmitButton>
      </div>
    </FormShell>
  );
}
