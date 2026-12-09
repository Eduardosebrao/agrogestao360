"use client";
import { FormShell, Field, SubmitButton, FormGrid } from "@/components/app/form";
import { Input, NativeSelect, Checkbox, Label } from "@/components/ui/input";
import { saveHealthProductAction } from "../actions";

type P = { id: string; kind: string; name: string; manufacturer: string | null; target: string | null; default_interval_days: number | null; default_dose: string | null; active: boolean };

export function ProductForm({ product, onDone }: { product?: P; onDone?: () => void }) {
  return (
    <FormShell action={saveHealthProductAction} onSuccess={onDone} resetOnSuccess={!product}>
      {product && <input type="hidden" name="id" value={product.id} />}
      <FormGrid cols={2}>
        <Field label="Tipo" name="kind" required>
          <NativeSelect defaultValue={product?.kind ?? "vacina"}><option value="vacina">Vacina</option><option value="vermifugo">Vermífugo</option></NativeSelect>
        </Field>
        <Field label="Nome" name="name" required><Input defaultValue={product?.name} /></Field>
        <Field label="Fabricante" name="manufacturer"><Input defaultValue={product?.manufacturer ?? ""} /></Field>
        <Field label="Doença alvo / princípio ativo" name="target"><Input defaultValue={product?.target ?? ""} /></Field>
        <Field label="Intervalo padrão (dias)" name="default_interval_days" hint="Sugere a próxima aplicação"><Input type="number" min={1} defaultValue={product?.default_interval_days ?? ""} /></Field>
        <Field label="Dose padrão" name="default_dose"><Input defaultValue={product?.default_dose ?? ""} placeholder="Ex.: 5 mL SC" /></Field>
      </FormGrid>
      <div className="flex items-center gap-2"><Checkbox id={`active-${product?.id ?? "new"}`} name="active" defaultChecked={product ? product.active : true} /><Label htmlFor={`active-${product?.id ?? "new"}`}>Ativo</Label></div>
      <div className="flex justify-end"><SubmitButton>{product ? "Salvar" : "Cadastrar produto"}</SubmitButton></div>
    </FormShell>
  );
}
