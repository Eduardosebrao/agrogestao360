"use client";
import { FormShell, Field, SubmitButton } from "@/components/app/form";
import { Input } from "@/components/ui/input";
import { changeOwnPasswordAction } from "../administracao/actions";

export function PasswordForm() {
  return (
    <FormShell action={changeOwnPasswordAction} resetOnSuccess>
      <Field label="Nova senha" name="password" required hint="Mínimo 8 caracteres, com letras e números"><Input type="password" autoComplete="new-password" /></Field>
      <Field label="Confirme a nova senha" name="confirm" required><Input type="password" autoComplete="new-password" /></Field>
      <div className="flex justify-end"><SubmitButton>Alterar senha</SubmitButton></div>
    </FormShell>
  );
}
