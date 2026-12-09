"use client";
import * as React from "react";
import Link from "next/link";
import { Trash2, Mail } from "lucide-react";
import { FormShell, Field, SubmitButton, FormGrid, FormActions, useFieldError } from "@/components/app/form";
import { Input, NativeSelect, Checkbox, Label } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { ConfirmAction } from "@/components/app/confirm-action";
import { createUserAction, linkUserFarmAction, unlinkUserFarmAction, updateUserAction, sendResetLinkAction } from "../actions";

type Opt = { id: string; name: string };
type Role = { code: string; name: string };

function FarmsError() {
  const e = useFieldError("farm_ids");
  return e ? <p className="text-xs font-medium text-destructive">{e}</p> : null;
}

export function NewUserForm({ farms, roles }: { farms: Opt[]; roles: Role[] }) {
  return (
    <FormShell action={createUserAction}>
      <FormGrid cols={2}>
        <Field label="Nome completo" name="full_name" required><Input /></Field>
        <Field label="E-mail (login)" name="email" required><Input type="email" autoComplete="off" /></Field>
        <Field label="Senha inicial" name="password" required hint="Mínimo 8 caracteres com letras e números. Oriente o usuário a trocá-la no primeiro acesso.">
          <Input type="password" autoComplete="new-password" />
        </Field>
        <Field label="Telefone" name="phone"><Input /></Field>
        <Field label="Perfil" name="role_code" required>
          <NativeSelect defaultValue=""><option value="">Selecione</option>{roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</NativeSelect>
        </Field>
      </FormGrid>
      <div className="space-y-2">
        <p className="text-sm font-medium">Fazendas com acesso <span className="text-destructive">*</span></p>
        <div className="grid gap-2 sm:grid-cols-3">
          {farms.map((f) => (
            <label key={f.id} className="flex items-center gap-2 rounded-lg border p-3 text-sm cursor-pointer hover:bg-muted/50">
              <Checkbox name="farm_ids" value={f.id} /> {f.name}
            </label>
          ))}
        </div>
        <FarmsError />
      </div>
      <FormActions>
        <Link href="/administracao/usuarios" className={buttonVariants({ variant: "outline" })}>Cancelar</Link>
        <SubmitButton>Criar usuário</SubmitButton>
      </FormActions>
    </FormShell>
  );
}

export function EditUserForm({ user, isSelf, canSetOwner }: {
  user: { id: string; full_name: string; phone: string | null; active: boolean; tenant_role: string | null; email: string }; isSelf: boolean; canSetOwner: boolean;
}) {
  return (
    <FormShell action={updateUserAction}>
      <input type="hidden" name="id" value={user.id} />
      <FormGrid cols={2}>
        <Field label="Nome completo" name="full_name" required><Input defaultValue={user.full_name} /></Field>
        <Field label="Telefone" name="phone"><Input defaultValue={user.phone ?? ""} /></Field>
      </FormGrid>
      <div className="flex flex-wrap gap-6">
        <div className="flex items-center gap-2">
          <Checkbox id="active" name="active" defaultChecked={user.active} disabled={isSelf} />
          <Label htmlFor="active">Usuário ativo</Label>
          {isSelf && <input type="hidden" name="active" value="on" />}
        </div>
        {canSetOwner && !isSelf && (
          <div className="flex items-center gap-2">
            <Checkbox id="is_owner" name="is_owner" defaultChecked={user.tenant_role === "owner"} />
            <Label htmlFor="is_owner">Proprietário (acesso total a todas as fazendas)</Label>
          </div>
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
        <ConfirmAction title="Enviar link de redefinição de senha?" description={`Um e-mail será enviado para ${user.email}.`} confirmLabel="Enviar" onConfirm={() => sendResetLinkAction(user.email)}>
          <Mail /> Enviar redefinição de senha
        </ConfirmAction>
        <SubmitButton>Salvar</SubmitButton>
      </div>
    </FormShell>
  );
}

export function LinkFarmForm({ userId, farms, roles }: { userId: string; farms: Opt[]; roles: Role[] }) {
  return (
    <FormShell action={linkUserFarmAction} className="space-y-3">
      <input type="hidden" name="user_id" value={userId} />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="Fazenda" name="farm_id"><NativeSelect defaultValue=""><option value="">Selecione</option>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</NativeSelect></Field>
        <Field label="Perfil" name="role_code"><NativeSelect defaultValue=""><option value="">Selecione</option>{roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</NativeSelect></Field>
        <SubmitButton variant="secondary">Adicionar / alterar</SubmitButton>
      </div>
    </FormShell>
  );
}

export function UnlinkButton({ id, farm }: { id: string; farm: string }) {
  return (
    <ConfirmAction variant="ghost" size="sm" confirmVariant="destructive" title="Remover acesso?" description={`O usuário perderá o acesso à fazenda ${farm}.`} confirmLabel="Remover" onConfirm={() => unlinkUserFarmAction(id)}>
      <Trash2 className="text-destructive" />
    </ConfirmAction>
  );
}
