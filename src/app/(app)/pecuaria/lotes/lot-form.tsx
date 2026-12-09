"use client";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions } from "@/components/app/form";
import { Input, NativeSelect, Textarea, Checkbox, Label } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { saveLotAction } from "./actions";

type Lot = { id: string; farm_id: string; code: string; name: string | null; category_id: string | null; description: string | null; active: boolean; row_version: number };

export function LotForm({
  farms, categories, lot, defaultFarmId, readOnly,
}: {
  farms: { id: string; name: string }[]; categories: { id: string; name: string }[]; lot?: Lot; defaultFarmId?: string; readOnly?: boolean;
}) {
  return (
    <FormShell action={saveLotAction}>
      {lot && <><input type="hidden" name="id" value={lot.id} /><input type="hidden" name="row_version" value={lot.row_version} /><input type="hidden" name="farm_id" value={lot.farm_id} /></>}
      <fieldset disabled={readOnly} className="space-y-5">
        <FormGrid cols={3}>
          <Field label="Fazenda" name={lot ? "_farm" : "farm_id"} required>
            <NativeSelect defaultValue={lot?.farm_id ?? defaultFarmId ?? (farms.length === 1 ? farms[0].id : "")} disabled={!!lot}>
              <option value="">Selecione</option>
              {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label="Código" name="code" required hint="Único na fazenda. Ex.: L07">
            <Input defaultValue={lot?.code} maxLength={30} className="uppercase" />
          </Field>
          <Field label="Nome / descrição curta" name="name">
            <Input defaultValue={lot?.name ?? ""} maxLength={100} placeholder="Ex.: Recria machos" />
          </Field>
          <Field label="Categoria (opcional)" name="category_id">
            <NativeSelect defaultValue={lot?.category_id ?? ""}>
              <option value="">Mista / não definida</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
        <Field label="Observações" name="description"><Textarea defaultValue={lot?.description ?? ""} rows={2} /></Field>
        <div className="flex items-center gap-2">
          <Checkbox id="active" name="active" defaultChecked={lot ? lot.active : true} />
          <Label htmlFor="active">Lote ativo</Label>
          <span className="text-xs text-muted-foreground">— lotes inativos não recebem novas movimentações</span>
        </div>
      </fieldset>
      <FormActions>
        <Link href="/pecuaria/lotes" className={buttonVariants({ variant: "outline" })}>Voltar</Link>
        {!readOnly && <SubmitButton>{lot ? "Salvar alterações" : "Criar lote"}</SubmitButton>}
      </FormActions>
    </FormShell>
  );
}
