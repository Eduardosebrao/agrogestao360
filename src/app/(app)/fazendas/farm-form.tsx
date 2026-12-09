"use client";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions } from "@/components/app/form";
import { Input, Textarea, Checkbox, Label } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { createFarmAction, updateFarmAction } from "./actions";

type Farm = {
  id: string; code: string; name: string; total_area_ha: number; planted_area_ha: number; city: string | null;
  state: string | null; owner_name: string | null; notes: string | null; active: boolean; row_version: number;
};

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
const num = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));

export function FarmForm({ farm, readOnly }: { farm?: Farm; readOnly?: boolean }) {
  return (
    <FormShell action={farm ? updateFarmAction : createFarmAction}>
      {farm && <><input type="hidden" name="id" value={farm.id} /><input type="hidden" name="row_version" value={farm.row_version} /></>}
      <fieldset disabled={readOnly} className="space-y-5">
        <FormGrid cols={3}>
          <Field label="Código" name="code" required hint="Único na empresa. Ex.: SH01">
            <Input defaultValue={farm?.code} maxLength={20} className="uppercase" />
          </Field>
          <Field label="Nome da fazenda" name="name" required className="sm:col-span-2">
            <Input defaultValue={farm?.name} maxLength={150} />
          </Field>
          <Field label="Área total (ha)" name="total_area_ha" required hint="Deve ser maior que zero">
            <Input inputMode="decimal" defaultValue={num(farm?.total_area_ha)} placeholder="0,00" />
          </Field>
          <Field label="Área plantada (ha)" name="planted_area_ha" hint="Usada no dashboard consolidado">
            <Input inputMode="decimal" defaultValue={num(farm?.planted_area_ha)} placeholder="0,00" />
          </Field>
          <Field label="Responsável / proprietário" name="owner_name">
            <Input defaultValue={farm?.owner_name ?? ""} />
          </Field>
          <Field label="Município" name="city" className="sm:col-span-2">
            <Input defaultValue={farm?.city ?? ""} />
          </Field>
          <Field label="UF" name="state">
            <select defaultValue={farm?.state ?? ""} className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm">
              <option value="">Selecione</option>
              {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
            </select>
          </Field>
        </FormGrid>
        <Field label="Observações" name="notes">
          <Textarea defaultValue={farm?.notes ?? ""} rows={3} />
        </Field>
        <div className="flex items-center gap-2">
          <Checkbox id="active" name="active" defaultChecked={farm ? farm.active : true} />
          <Label htmlFor="active">Fazenda ativa</Label>
          <span className="text-xs text-muted-foreground">— fazendas inativas ficam somente para consulta</span>
        </div>
      </fieldset>
      <FormActions>
        <Link href="/fazendas" className={buttonVariants({ variant: "outline" })}>Voltar</Link>
        {!readOnly && <SubmitButton>{farm ? "Salvar alterações" : "Cadastrar fazenda"}</SubmitButton>}
      </FormActions>
    </FormShell>
  );
}
