"use client";
import * as React from "react";
import Link from "next/link";
import { FormShell, Field, SubmitButton, FormGrid, FormActions } from "@/components/app/form";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Button, buttonVariants } from "@/components/ui/button";
import { createAnimalAction, updateAnimalAction } from "./actions";
import { todayISO } from "@/lib/format";

type Opt = { id: string; name: string };
type Category = { id: string; name: string; sex: string | null };
type Lot = { id: string; code: string; name: string | null; farm_id: string };
export type AnimalFormValue = {
  id: string; farm_id: string; ear_tag: string; rfid: string | null; name: string | null; sex: string; category_id: string;
  lot_id: string | null; breed: string | null; coat: string | null; birth_date: string | null; entry_date: string;
  origin: string; notes: string | null; row_version: number;
};

export function AnimalForm({
  farms, categories, lots, animal, defaultFarmId,
}: {
  farms: Opt[]; categories: Category[]; lots: Lot[]; animal?: AnimalFormValue; defaultFarmId?: string;
}) {
  const [farmId, setFarmId] = React.useState(animal?.farm_id ?? defaultFarmId ?? (farms.length === 1 ? farms[0].id : ""));
  const [sex, setSex] = React.useState(animal?.sex ?? "");
  const farmLots = lots.filter((l) => l.farm_id === farmId);
  const cats = categories.filter((c) => !c.sex || !sex || c.sex === sex);
  const anotherRef = React.useRef<HTMLInputElement>(null);

  return (
    <FormShell action={animal ? updateAnimalAction : createAnimalAction} resetOnSuccess={!animal}>
      {animal && <><input type="hidden" name="id" value={animal.id} /><input type="hidden" name="row_version" value={animal.row_version} /></>}
      <input type="hidden" name="_another" ref={anotherRef} defaultValue="0" />
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Identificação</h3>
        <FormGrid cols={3}>
          <Field label="Fazenda" name="farm_id" required>
            <NativeSelect value={farmId} onChange={(e) => setFarmId(e.target.value)} disabled={!!animal}>
              <option value="">Selecione</option>
              {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </NativeSelect>
          </Field>
          {animal && <input type="hidden" name="farm_id" value={animal.farm_id} />}
          <Field label="Brinco" name="ear_tag" required hint="Único por fazenda">
            <Input defaultValue={animal?.ear_tag} maxLength={30} className="uppercase" autoFocus={!animal} />
          </Field>
          <Field label="RFID (opcional)" name="rfid" hint="Número do chip eletrônico">
            <Input defaultValue={animal?.rfid ?? ""} maxLength={64} inputMode="numeric" />
          </Field>
          <Field label="Nome (opcional)" name="name">
            <Input defaultValue={animal?.name ?? ""} maxLength={80} />
          </Field>
          <Field label="Sexo" name="sex" required>
            <NativeSelect value={sex} onChange={(e) => setSex(e.target.value)}>
              <option value="">Selecione</option>
              <option value="M">Macho</option>
              <option value="F">Fêmea</option>
            </NativeSelect>
          </Field>
          <Field label="Categoria" name="category_id" required>
            <NativeSelect defaultValue={animal?.category_id ?? ""} key={sex}>
              <option value="">Selecione</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
        </FormGrid>
      </section>
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Manejo e origem</h3>
        <FormGrid cols={3}>
          {animal ? (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Lote atual</p>
              <p className="flex h-10 items-center rounded-md border bg-muted/50 px-3 text-sm">
                {lots.find((l) => l.id === animal.lot_id)?.code ?? "Sem lote"}
              </p>
              <p className="text-xs text-muted-foreground">Para trocar de lote, use Movimentações (gera histórico).</p>
            </div>
          ) : (
            <Field label="Lote inicial" name="lot_id" hint={farmId ? undefined : "Selecione a fazenda primeiro"}>
              <NativeSelect defaultValue="" key={farmId}>
                <option value="">Sem lote</option>
                {farmLots.map((l) => <option key={l.id} value={l.id}>{l.code}{l.name ? ` — ${l.name}` : ""}</option>)}
              </NativeSelect>
            </Field>
          )}
          <Field label="Raça" name="breed">
            <Input defaultValue={animal?.breed ?? ""} list="breeds" />
          </Field>
          <Field label="Pelagem" name="coat">
            <Input defaultValue={animal?.coat ?? ""} />
          </Field>
          <Field label="Data de nascimento" name="birth_date">
            <Input type="date" defaultValue={animal?.birth_date ?? ""} max={todayISO()} />
          </Field>
          <Field label="Data de entrada" name="entry_date" required>
            <Input type="date" defaultValue={animal?.entry_date ?? todayISO()} max={todayISO()} />
          </Field>
          <Field label="Origem" name="origin" required>
            <NativeSelect defaultValue={animal?.origin ?? "nascimento"}>
              <option value="nascimento">Nascimento</option>
              <option value="compra">Compra</option>
              <option value="transferencia">Transferência</option>
              <option value="outro">Outro</option>
            </NativeSelect>
          </Field>
        </FormGrid>
        <datalist id="breeds">
          {["Nelore", "Angus", "Angus x Nelore", "Brahman", "Senepol", "Tabapuã", "Guzerá", "Girolando", "Hereford", "Mestiço"].map((b) => <option key={b} value={b} />)}
        </datalist>
        <Field label="Observações" name="notes">
          <Textarea defaultValue={animal?.notes ?? ""} rows={2} />
        </Field>
      </section>
      <FormActions>
        <Link href={animal ? `/pecuaria/animais/${animal.id}` : "/pecuaria/animais"} className={buttonVariants({ variant: "outline" })}>Cancelar</Link>
        {!animal && (
          <Button type="submit" variant="secondary" onClick={() => { if (anotherRef.current) anotherRef.current.value = "1"; }}>
            Salvar e cadastrar outro
          </Button>
        )}
        <SubmitButton onClick={() => { if (anotherRef.current) anotherRef.current.value = "0"; }}>
          {animal ? "Salvar alterações" : "Cadastrar animal"}
        </SubmitButton>
      </FormActions>
    </FormShell>
  );
}
