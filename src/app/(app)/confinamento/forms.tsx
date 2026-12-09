"use client";
import * as React from "react";
import { FormShell, Field, SubmitButton, FormGrid } from "@/components/app/form";
import { FormDialogContext } from "@/components/app/form-dialog";
import { Input, NativeSelect, Textarea, Checkbox, Label } from "@/components/ui/input";
import { savePenAction, saveDietAction } from "./actions";

const n = (v: unknown) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

type Pen = { id: string; farm_id: string; code: string; name: string | null; capacity: number; area_m2: number | null; trough_length_m: number | null; active: boolean; row_version: number };

export function PenForm({ farms, pen, defaultFarmId }: { farms: { id: string; name: string }[]; pen?: Pen; defaultFarmId?: string }) {
  const close = React.useContext(FormDialogContext);
  return (
    <FormShell action={savePenAction} onSuccess={close}>
      {pen && <><input type="hidden" name="id" value={pen.id} /><input type="hidden" name="row_version" value={pen.row_version} /><input type="hidden" name="farm_id" value={pen.farm_id} /></>}
      <FormGrid cols={2}>
        <Field label="Fazenda" name={pen ? "_farm" : "farm_id"} required>
          <NativeSelect defaultValue={pen?.farm_id ?? defaultFarmId ?? (farms.length === 1 ? farms[0].id : "")} disabled={!!pen}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Código" name="code" required hint="Único na fazenda"><Input defaultValue={pen?.code} className="uppercase" /></Field>
        <Field label="Nome" name="name"><Input defaultValue={pen?.name ?? ""} /></Field>
        <Field label="Capacidade (cabeças)" name="capacity" required><Input type="number" min={1} defaultValue={pen?.capacity ?? ""} /></Field>
        <Field label="Área (m²)" name="area_m2"><Input inputMode="decimal" defaultValue={n(pen?.area_m2)} /></Field>
        <Field label="Comprimento de cocho (m)" name="trough_length_m"><Input inputMode="decimal" defaultValue={n(pen?.trough_length_m)} /></Field>
      </FormGrid>
      <div className="flex items-center gap-2"><Checkbox id="pen-active" name="active" defaultChecked={pen ? pen.active : true} /><Label htmlFor="pen-active">Curral ativo</Label></div>
      <div className="flex justify-end"><SubmitButton>{pen ? "Salvar" : "Cadastrar curral"}</SubmitButton></div>
    </FormShell>
  );
}

type Diet = { id: string; code: string; name: string; description: string | null; dry_matter_pct: number | null; cost_per_kg: number | null; active: boolean };

export function DietForm({ diet }: { diet?: Diet }) {
  const close = React.useContext(FormDialogContext);
  return (
    <FormShell action={saveDietAction} onSuccess={close}>
      {diet && <input type="hidden" name="id" value={diet.id} />}
      <FormGrid cols={2}>
        <Field label="Código" name="code" required><Input defaultValue={diet?.code} className="uppercase" /></Field>
        <Field label="Nome" name="name" required><Input defaultValue={diet?.name} /></Field>
        <Field label="Matéria seca (%)" name="dry_matter_pct"><Input inputMode="decimal" defaultValue={n(diet?.dry_matter_pct)} /></Field>
        <Field label="Custo (R$/kg matéria natural)" name="cost_per_kg"><Input inputMode="decimal" defaultValue={n(diet?.cost_per_kg)} placeholder="0,00" /></Field>
      </FormGrid>
      <Field label="Composição / descrição" name="description"><Textarea defaultValue={diet?.description ?? ""} rows={3} /></Field>
      <div className="flex items-center gap-2"><Checkbox id="diet-active" name="active" defaultChecked={diet ? diet.active : true} /><Label htmlFor="diet-active">Dieta ativa</Label></div>
      <div className="flex justify-end"><SubmitButton>{diet ? "Salvar" : "Cadastrar dieta"}</SubmitButton></div>
    </FormShell>
  );
}
