"use client";
import * as React from "react";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions, useFieldError } from "@/components/app/form";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { AnimalPicker, type PickerAnimal } from "@/components/app/animal-picker";
import { registerDewormingAction, registerVaccinationAction } from "./actions";
import { addDaysISO, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";

type Product = { id: string; name: string; default_interval_days: number | null; default_dose: string | null };
type Lot = { id: string; code: string; name: string | null; farm_id: string };

function TargetError() {
  const e = useFieldError("animal_ids");
  return e ? <p className="text-xs font-medium text-destructive">{e}</p> : null;
}

export function HealthForm({
  kind, farms, products, lots, animals, defaultResponsible, initialFarm, initialAnimals = [], initialProduct,
}: {
  kind: "vacina" | "vermifugo"; farms: { id: string; name: string }[]; products: Product[]; lots: Lot[];
  animals: PickerAnimal[]; defaultResponsible: string; initialFarm?: string; initialAnimals?: string[]; initialProduct?: string;
}) {
  const [farmId, setFarmId] = React.useState(initialFarm ?? (farms.length === 1 ? farms[0].id : ""));
  const [mode, setMode] = React.useState<"animal" | "lote">("animal");
  const [selected, setSelected] = React.useState<string[]>(initialAnimals);
  const [productId, setProductId] = React.useState(initialProduct && products.some((p) => p.id === initialProduct) ? initialProduct : "");
  const [applied, setApplied] = React.useState(todayISO());
  const product = products.find((p) => p.id === productId);
  const nextDefault = product?.default_interval_days ? addDaysISO(applied, product.default_interval_days) : "";
  const nextName = kind === "vacina" ? "next_dose_date" : "next_application_date";
  const farmLots = lots.filter((l) => l.farm_id === farmId);
  const isVac = kind === "vacina";

  return (
    <FormShell action={isVac ? registerVaccinationAction : registerDewormingAction}>
      <input type="hidden" name="target_mode" value={mode} />
      <input type="hidden" name="farm_id" value={farmId} />
      <FormGrid cols={3}>
        <Field label="Fazenda" name="_farm" required>
          <NativeSelect value={farmId} onChange={(e) => { setFarmId(e.target.value); setSelected([]); }}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label={isVac ? "Vacina" : "Produto (vermífugo)"} name="product_id" required>
          <NativeSelect value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Selecione</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Data da aplicação" name="applied_at" required>
          <Input type="date" value={applied} max={todayISO()} onChange={(e) => setApplied(e.target.value)} />
        </Field>
        <Field label="Dose" name="dose">
          <Input key={productId} defaultValue={product?.default_dose ?? ""} placeholder="Ex.: 5 mL SC" />
        </Field>
        <Field label="Responsável" name="responsible_name" required={isVac}>
          <Input defaultValue={defaultResponsible} />
        </Field>
        <Field label="Próxima aplicação" name={nextName} hint={product?.default_interval_days ? `Sugerida: intervalo de ${product.default_interval_days} dias` : "Opcional"}>
          <Input type="date" key={`${productId}-${applied}`} defaultValue={nextDefault} min={addDaysISO(applied, 1)} />
        </Field>
        {isVac && (
          <Field label="Partida / lote do fabricante" name="product_batch"><Input /></Field>
        )}
      </FormGrid>
      <div className="space-y-2">
        <p className="text-sm font-medium">Aplicar em <span className="text-destructive">*</span></p>
        <div className="inline-flex rounded-lg bg-muted p-1 text-sm">
          {(["animal", "lote"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)}
              className={cn("rounded-md px-3 py-1.5 font-medium cursor-pointer", mode === m ? "bg-card shadow-sm" : "text-muted-foreground")}>
              {m === "animal" ? "Animais selecionados" : "Lote inteiro"}
            </button>
          ))}
        </div>
        {!farmId ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Selecione a fazenda.</p>
        ) : mode === "animal" ? (
          <AnimalPicker animals={animals.filter((a) => a.farm_id === farmId)} lots={farmLots} selected={selected} onChange={setSelected} />
        ) : (
          <div className="max-w-sm">
            <NativeSelect name="lot_id" defaultValue="">
              <option value="">Selecione o lote</option>
              {farmLots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}
            </NativeSelect>
            <p className="mt-1 text-xs text-muted-foreground">Será registrado um lançamento para cada animal ativo do lote.</p>
          </div>
        )}
        <TargetError />
      </div>
      <Field label="Observações" name="notes"><Textarea rows={2} /></Field>
      <FormActions>
        <Link href={isVac ? "/sanidade/vacinacao" : "/sanidade/vermifugacao"} className={buttonVariants({ variant: "outline" })}>Cancelar</Link>
        <SubmitButton>{isVac ? "Registrar vacinação" : "Registrar vermifugação"}</SubmitButton>
      </FormActions>
    </FormShell>
  );
}
