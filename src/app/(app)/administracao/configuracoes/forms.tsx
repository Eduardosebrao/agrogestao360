"use client";
import * as React from "react";
import { FormShell, Field, SubmitButton, FormGrid } from "@/components/app/form";
import { FormDialogContext } from "@/components/app/form-dialog";
import { Input, NativeSelect, Checkbox, Label } from "@/components/ui/input";
import { saveEquipmentAction, saveSettingsAction } from "../actions";

const n = (v: unknown) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

export function SettingsForm({ settings, readOnly }: { settings: Record<string, number>; readOnly: boolean }) {
  return (
    <FormShell action={saveSettingsAction}>
      <fieldset disabled={readOnly} className="space-y-5">
        <FormGrid cols={2}>
          <Field label="Peso mínimo aceito na pesagem (kg)" name="peso_minimo_kg" required><Input inputMode="decimal" defaultValue={n(settings.peso_minimo_kg)} /></Field>
          <Field label="Peso máximo aceito na pesagem (kg)" name="peso_maximo_kg" required><Input inputMode="decimal" defaultValue={n(settings.peso_maximo_kg)} /></Field>
          <Field label="Alerta de próxima aplicação (dias de antecedência)" name="alerta_dias_proxima_dose" required><Input type="number" min={1} defaultValue={settings.alerta_dias_proxima_dose} /></Field>
          <Field label="Meta de GMD no confinamento (kg/dia)" name="gmd_meta_confinamento_kg" required><Input inputMode="decimal" defaultValue={n(settings.gmd_meta_confinamento_kg)} /></Field>
        </FormGrid>
      </fieldset>
      {!readOnly && <div className="flex justify-end"><SubmitButton>Salvar configurações</SubmitButton></div>}
    </FormShell>
  );
}

type Eq = { id: string; farm_id: string; name: string; equipment_type: string; connection_type: string; manufacturer: string | null; model: string | null; address: string | null; port: number | null; active: boolean };

export function EquipmentForm({ farms, equipment }: { farms: { id: string; name: string }[]; equipment?: Eq }) {
  const close = React.useContext(FormDialogContext);
  return (
    <FormShell action={saveEquipmentAction} onSuccess={close}>
      {equipment && <><input type="hidden" name="id" value={equipment.id} /><input type="hidden" name="farm_id" value={equipment.farm_id} /></>}
      <FormGrid cols={2}>
        <Field label="Fazenda" name={equipment ? "_farm" : "farm_id"} required>
          <NativeSelect defaultValue={equipment?.farm_id ?? (farms.length === 1 ? farms[0].id : "")} disabled={!!equipment}><option value="">Selecione</option>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect>
        </Field>
        <Field label="Nome" name="name" required><Input defaultValue={equipment?.name} /></Field>
        <Field label="Tipo" name="equipment_type" required>
          <NativeSelect defaultValue={equipment?.equipment_type ?? "balanca"}><option value="balanca">Balança</option><option value="leitor_rfid">Leitor RFID</option><option value="bastao_rfid">Bastão RFID</option></NativeSelect>
        </Field>
        <Field label="Conexão" name="connection_type" required hint="TCP/IP e Bluetooth: cadastro preparado; comunicação pendente de homologação">
          <NativeSelect defaultValue={equipment?.connection_type ?? "simulador"}><option value="simulador">Simulador</option><option value="tcp_ip">TCP/IP</option><option value="bluetooth">Bluetooth</option><option value="serial">Serial</option></NativeSelect>
        </Field>
        <Field label="Fabricante" name="manufacturer"><Input defaultValue={equipment?.manufacturer ?? ""} /></Field>
        <Field label="Modelo" name="model"><Input defaultValue={equipment?.model ?? ""} /></Field>
        <Field label="Endereço (IP / MAC)" name="address"><Input defaultValue={equipment?.address ?? ""} /></Field>
        <Field label="Porta" name="port"><Input type="number" defaultValue={equipment?.port ?? ""} /></Field>
      </FormGrid>
      <div className="flex items-center gap-2"><Checkbox id="eq-active" name="active" defaultChecked={equipment ? equipment.active : true} /><Label htmlFor="eq-active">Ativo</Label></div>
      <div className="flex justify-end"><SubmitButton>Salvar equipamento</SubmitButton></div>
    </FormShell>
  );
}
