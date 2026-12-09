"use client";
import * as React from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export const FormDialogContext = React.createContext<() => void>(() => {});

/** Diálogo para formulários curtos (cadastros auxiliares). Os filhos podem fechar via FormDialogContext. */
export function FormDialog({
  title, description, edit, triggerLabel, children, wide,
}: {
  title: string; description?: string; edit?: boolean; triggerLabel?: string; children: React.ReactNode; wide?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {edit ? <Button variant="ghost" size="sm"><Pencil /> Editar</Button> : <Button><Plus /> {triggerLabel ?? "Novo"}</Button>}
      </DialogTrigger>
      <DialogContent className={wide ? "max-w-2xl" : undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <FormDialogContext.Provider value={() => setOpen(false)}>{children}</FormDialogContext.Provider>
      </DialogContent>
    </Dialog>
  );
}
