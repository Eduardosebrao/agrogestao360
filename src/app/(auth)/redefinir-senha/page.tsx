"use client";
import { FormShell, Field, SubmitButton } from "@/components/app/form";
import { Input } from "@/components/ui/input";
import { updatePasswordAction } from "../actions";

export default function ResetPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Criar nova senha</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">A senha deve ter ao menos 8 caracteres, com letras e números.</p>
      <FormShell action={updatePasswordAction}>
        <Field label="Nova senha" name="password" required>
          <Input type="password" autoComplete="new-password" />
        </Field>
        <Field label="Confirme a nova senha" name="confirm" required>
          <Input type="password" autoComplete="new-password" />
        </Field>
        <SubmitButton className="w-full" size="lg">Salvar nova senha</SubmitButton>
      </FormShell>
    </>
  );
}
