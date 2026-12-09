"use client";
import * as React from "react";
import { useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/actions";

/** Botão com diálogo de confirmação que executa uma server action sem formulário. */
export function ConfirmAction({
  title, description, confirmLabel = "Confirmar", onConfirm, children, variant = "outline", size, confirmVariant = "default",
}: {
  title: string; description: React.ReactNode; confirmLabel?: string;
  onConfirm: () => Promise<ActionState>; children: React.ReactNode;
  variant?: ButtonProps["variant"]; size?: ButtonProps["size"]; confirmVariant?: ButtonProps["variant"];
}) {
  const [open, setOpen] = React.useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size}>{children}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancelar</Button>
          <Button
            variant={confirmVariant}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await onConfirm();
                if (r.ok) {
                  toast.success(r.message ?? "Operação realizada.");
                  setOpen(false);
                  if (r.redirectTo) router.push(r.redirectTo); else router.refresh();
                } else toast.error(r.message ?? "Não foi possível concluir.");
              })
            }
          >
            {pending ? "Processando..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
