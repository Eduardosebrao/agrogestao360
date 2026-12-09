"use client";
import * as React from "react";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions, useFieldError } from "@/components/app/form";
import { Input, NativeSelect } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { AnimalPicker, type PickerAnimal } from "@/components/app/animal-picker";
import { moveAnimalsAction } from "../actions";
import { todayISO } from "@/lib/format";

type Lot = { id: string; code: string; name: string | null; farm_id: string; active: boolean };

function PickerError() {
  const e = useFieldError("animal_ids");
  return e ? <p className="text-xs font-medium text-destructive">{e}</p> : null;
}

export function MovementForm({
  farms, lots, animals, initialFarm, initialLot, initialAnimal,
}: {
  farms: { id: string; name: string }[]; lots: Lot[]; animals: PickerAnimal[];
  initialFarm?: string; initialLot?: string; initialAnimal?: string;
}) {
  const [farmId, setFarmId] = React.useState(initialFarm ?? (farms.length === 1 ? farms[0].id : ""));
  const [selected, setSelected] = React.useState<string[]>(initialAnimal ? [initialAnimal] : []);
  const farmLots = lots.filter((l) => l.farm_id === farmId);
  const farmAnimals = animals.filter((a) => a.farm_id === farmId);
  return (
    <FormShell action={moveAnimalsAction}>
      <FormGrid cols={3}>
        <Field label="Fazenda" name="_farm" required>
          <NativeSelect value={farmId} onChange={(e) => { setFarmId(e.target.value); setSelected([]); }}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Lote de destino" name="to_lot_id" required>
          <NativeSelect defaultValue="" key={farmId}>
            <option value="">Selecione</option>
            {farmLots.filter((l) => l.active).map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Data da movimentação" name="movement_date" required>
          <Input type="date" defaultValue={todayISO()} max={todayISO()} />
        </Field>
      </FormGrid>
      <Field label="Motivo (opcional)" name="reason">
        <Input placeholder="Ex.: Apartação, desmama, ajuste de lotação" maxLength={300} />
      </Field>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Animais a movimentar <span className="text-destructive">*</span></p>
        {farmId ? (
          <AnimalPicker animals={farmAnimals} lots={farmLots} selected={selected} onChange={setSelected} initialLot={initialLot} />
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Selecione a fazenda para listar os animais.</p>
        )}
        <PickerError />
      </div>
      <FormActions>
        <Link href="/pecuaria/movimentacoes" className={buttonVariants({ variant: "outline" })}>Cancelar</Link>
        <SubmitButton disabled={!selected.length}>Movimentar {selected.length || ""} animal(is)</SubmitButton>
      </FormActions>
    </FormShell>
  );
}
