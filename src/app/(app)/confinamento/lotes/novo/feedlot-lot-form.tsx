"use client";
import * as React from "react";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions } from "@/components/app/form";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { createFeedlotLotAction } from "../../actions";
import { todayISO, formatNumber } from "@/lib/format";

type Pen = { id: string; code: string; name: string | null; farm_id: string; capacity: number; occupied: number; active_lot_code: string | null };

export function FeedlotLotForm({ farms, pens, diets, defaultFarmId }: {
  farms: { id: string; name: string }[]; pens: Pen[]; diets: { id: string; name: string }[]; defaultFarmId?: string;
}) {
  const [farmId, setFarmId] = React.useState(defaultFarmId ?? (farms.length === 1 ? farms[0].id : ""));
  const farmPens = pens.filter((p) => p.farm_id === farmId);
  return (
    <FormShell action={createFeedlotLotAction}>
      <FormGrid cols={3}>
        <Field label="Fazenda" name="farm_id" required>
          <NativeSelect value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            <option value="">Selecione</option>
            {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Curral" name="pen_id" required hint="Currais com lote ativo ficam indisponíveis">
          <NativeSelect defaultValue="" key={farmId}>
            <option value="">Selecione</option>
            {farmPens.map((p) => (
              <option key={p.id} value={p.id} disabled={!!p.active_lot_code}>
                {p.code}{p.name ? ` — ${p.name}` : ""} · cap. {formatNumber(p.capacity)}{p.active_lot_code ? ` (ocupado: ${p.active_lot_code})` : ""}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Código do lote" name="code" required hint="Ex.: CF-2026-06"><Input className="uppercase" /></Field>
        <Field label="Data de início" name="start_date" required><Input type="date" defaultValue={todayISO()} max={todayISO()} /></Field>
        <Field label="Previsão de saída" name="expected_end_date"><Input type="date" /></Field>
        <Field label="Dieta inicial" name="diet_id">
          <NativeSelect defaultValue=""><option value="">Não definida</option>{diets.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</NativeSelect>
        </Field>
        <Field label="Peso alvo de saída (kg)" name="target_weight_kg"><Input inputMode="decimal" /></Field>
      </FormGrid>
      <Field label="Observações" name="notes"><Textarea rows={2} /></Field>
      <FormActions>
        <Link href="/confinamento/lotes" className={buttonVariants({ variant: "outline" })}>Cancelar</Link>
        <SubmitButton>Criar lote de confinamento</SubmitButton>
      </FormActions>
    </FormShell>
  );
}
