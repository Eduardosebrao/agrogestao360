"use client";
import * as React from "react";
import { Trash2 } from "lucide-react";
import { FormDialog, FormDialogContext } from "@/components/app/form-dialog";
import { ConfirmAction } from "@/components/app/confirm-action";
import { FormShell, Field, SubmitButton, FormGrid } from "@/components/app/form";
import { Input, Textarea, Checkbox, Label } from "@/components/ui/input";
import { deleteOwnerAction, saveOwnerAction } from "./actions";

export type OwnerRow = { id: string; name: string; document: string | null; phone: string | null; email: string | null; notes: string | null; active: boolean };

function OwnerForm({ owner }: { owner?: OwnerRow }) {
  const close = React.useContext(FormDialogContext);
  const key = owner?.id ?? "novo";
  return (
    <FormShell action={saveOwnerAction} onSuccess={close} resetOnSuccess={!owner}>
      {owner && <input type="hidden" name="id" value={owner.id} />}
      <FormGrid cols={2}>
        <Field label="Nome" name="name" required className="sm:col-span-2"><Input defaultValue={owner?.name} placeholder="Ex.: Hermas Brandão" /></Field>
        <Field label="CPF/CNPJ" name="document"><Input defaultValue={owner?.document ?? ""} /></Field>
        <Field label="Telefone" name="phone"><Input defaultValue={owner?.phone ?? ""} /></Field>
        <Field label="E-mail" name="email" className="sm:col-span-2"><Input type="email" defaultValue={owner?.email ?? ""} /></Field>
        <Field label="Observações" name="notes" className="sm:col-span-2"><Textarea rows={2} defaultValue={owner?.notes ?? ""} /></Field>
      </FormGrid>
      <div className="flex items-center gap-2">
        <Checkbox id={`owner-active-${key}`} name="active" defaultChecked={owner ? owner.active : true} />
        <Label htmlFor={`owner-active-${key}`}>Ativo</Label>
      </div>
      <div className="flex justify-end"><SubmitButton>{owner ? "Salvar" : "Cadastrar sócio"}</SubmitButton></div>
    </FormShell>
  );
}

export function OwnerDialog({ owner }: { owner?: OwnerRow }) {
  return (
    <FormDialog wide edit={!!owner} triggerLabel="Novo sócio" title={owner ? "Editar sócio" : "Novo sócio / proprietário"}
      description="Pessoa ou empresa dona de fazendas ou animais. Não precisa ter acesso ao sistema.">
      <OwnerForm owner={owner} />
    </FormDialog>
  );
}

export function DeleteOwnerButton({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmAction variant="ghost" size="sm" confirmVariant="destructive" confirmLabel="Excluir sócio" title={`Excluir ${name}?`}
      description="Só é possível excluir um sócio sem participação em fazendas ou animais. Para apenas deixar de usar, desmarque Ativo em Editar."
      onConfirm={() => deleteOwnerAction(id)}>
      <Trash2 className="text-destructive" /><span className="sr-only">Excluir</span>
    </ConfirmAction>
  );
}
