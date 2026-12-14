"use client";
import * as React from "react";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions, useFieldError } from "@/components/app/form";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { AnimalPicker, type PickerAnimal } from "@/components/app/animal-picker";
import { registerExitsAction } from "../actions";
import { EXIT_TYPE_LABEL, todayISO } from "@/lib/format";

function PickerError() {
  const a = useFieldError("animal_ids");
  const w = useFieldError("weights");
  const e = a ?? w;
  return e ? <p className="text-xs font-medium text-destructive">{e}</p> : null;
}

const CAUSE_HINT: Record<string, string> = {
  morte: "Ex.: tristeza parasitária, picada de cobra, acidente, causa desconhecida",
  perda: "Ex.: desaparecimento, roubo",
};

export function ExitForm({
  farms, animals, lots, initialFarm, initialAnimals = [], initialType,
}: {
  farms: { id: string; name: string }[]; animals: PickerAnimal[];
  lots: { id: string; code: string; name: string | null; farm_id: string }[];
  initialFarm?: string; initialAnimals?: string[]; initialType?: string;
}) {
  const [farmId, setFarmId] = React.useState(initialFarm ?? (farms.length === 1 ? farms[0].id : ""));
  const [selected, setSelected] = React.useState<string[]>(initialAnimals);
  const [type, setType] = React.useState(initialType && initialType in EXIT_TYPE_LABEL ? initialType : "");
  const [requestId] = React.useState(() => crypto.randomUUID());
  const needsCause = type === "morte" || type === "perda";
  const farmAnimals = animals.filter((a) => a.farm_id === farmId);
  const farmLots = lots.filter((l) => l.farm_id === farmId);
  return (
    <FormShell action={registerExitsAction}>
      <input type="hidden" name="client_request_id" value={requestId} />
      <FormGrid cols={3}>
        <Field label="Fazenda" name="_farm" required>
          <NativeSelect value={farmId} onChange={(e) => { setFarmId(e.target.value); setSelected([]); }}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Tipo de saída" name="exit_type" required>
          <NativeSelect value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Selecione</option>
            {Object.entries(EXIT_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Data da saída" name="exit_date" required>
          <Input type="date" defaultValue={todayISO()} max={todayISO()} />
        </Field>
        {needsCause ? (
          <Field label={type === "morte" ? "Causa da morte" : "Causa da perda"} name="cause" required hint={CAUSE_HINT[type]} className="sm:col-span-2">
            <Input maxLength={200} />
          </Field>
        ) : (
          <Field label={type === "venda" ? "Comprador" : "Destino"} name="destination" hint="Opcional" className="sm:col-span-2">
            <Input maxLength={200} placeholder={type === "venda" ? "Ex.: Frigorífico, outro produtor" : ""} />
          </Field>
        )}
      </FormGrid>
      <Field label="Observações" name="notes"><Textarea rows={2} maxLength={500} /></Field>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Animais <span className="text-destructive">*</span>
          <span className="ml-2 font-normal text-muted-foreground">Peso de saída é opcional (pré-preenchido com o último peso).</span></p>
        {farmId ? (
          <AnimalPicker animals={farmAnimals} lots={farmLots} selected={selected} onChange={setSelected}
            renderExtra={(a) => (
              <div className="flex items-center gap-1.5">
                <Input name={`weight_${a.id}`} defaultValue={a.last_weight_kg ? String(a.last_weight_kg).replace(".", ",") : ""}
                  inputMode="decimal" className="h-8 w-24 text-right" aria-label={`Peso de saída ${a.ear_tag}`} />
                <span className="text-xs text-muted-foreground">kg</span>
              </div>
            )} />
        ) : (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Selecione a fazenda para listar os animais.</p>
        )}
        <PickerError />
      </div>
      <div className="rounded-lg bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
        Os animais deixam de contar no rebanho ativo, saem do confinamento (se estiverem confinados) e o registro fica no histórico.
        Se lançar por engano, use <strong>Estornar</strong> na lista de saídas.
      </div>
      <FormActions>
        <Link href="/pecuaria/saidas" className={buttonVariants({ variant: "outline" })}>Cancelar</Link>
        <SubmitButton disabled={!selected.length || !type}>Registrar saída de {selected.length || ""} animal(is)</SubmitButton>
      </FormActions>
    </FormShell>
  );
}
