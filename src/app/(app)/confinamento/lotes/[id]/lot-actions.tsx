"use client";
import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LogOut, Lock } from "lucide-react";
import { FormShell, SubmitButton, FormGrid, Field } from "@/components/app/form";
import { AnimalPicker, type PickerAnimal } from "@/components/app/animal-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { addFeedlotAnimalsAction, closeFeedlotLotAction, removeFeedlotAnimalAction } from "../../actions";
import { todayISO, formatNumber } from "@/lib/format";

export function AddAnimalsForm({ lotId, startDate, animals, lots, freeSlots }: {
  lotId: string; startDate: string; animals: PickerAnimal[]; lots: { id: string; code: string; name: string | null }[]; freeSlots: number;
}) {
  const [sel, setSel] = React.useState<string[]>([]);
  const today = todayISO();
  return (
    <FormShell action={addFeedlotAnimalsAction} onSuccess={() => setSel([])}>
      <input type="hidden" name="feedlot_lot_id" value={lotId} />
      <FormGrid cols={3}>
        <Field label="Data de entrada" name="entry_date" required><Input type="date" defaultValue={today < startDate ? startDate : today} min={startDate} max={today} /></Field>
        <div className="flex items-end text-sm text-muted-foreground sm:col-span-2">
          Vagas disponíveis no curral: <strong className="ml-1 text-foreground">{formatNumber(freeSlots)}</strong>. Informe o peso de entrada de cada animal (pré-preenchido com o último peso registrado).
        </div>
      </FormGrid>
      <AnimalPicker animals={animals} lots={lots} selected={sel} onChange={setSel} maxHeight={320}
        renderExtra={(a) => (
          <div className="flex items-center gap-1.5">
            <Input name={`weight_${a.id}`} defaultValue={a.last_weight_kg ? String(a.last_weight_kg).replace(".", ",") : ""} inputMode="decimal" className="h-8 w-24 text-right" aria-label={`Peso de entrada ${a.ear_tag}`} />
            <span className="text-xs text-muted-foreground">kg</span>
          </div>
        )} />
      <div className="flex items-center justify-between">
        {sel.length > freeSlots ? <p className="text-sm text-destructive">Seleção excede as vagas disponíveis ({freeSlots}).</p> : <span />}
        <SubmitButton disabled={!sel.length || sel.length > freeSlots}>Incluir {sel.length || ""} animal(is) no confinamento</SubmitButton>
      </div>
    </FormShell>
  );
}

export function RemoveAnimalButton({ id, earTag, entryDate }: { id: string; earTag: string; entryDate: string }) {
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState(todayISO());
  const [weight, setWeight] = React.useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm"><LogOut /> Saída</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Registrar saída do animal {earTag}</DialogTitle><DialogDescription>Libera a vaga no curral. O peso de saída (opcional) é registrado como pesagem.</DialogDescription></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">Data de saída<Input type="date" value={date} min={entryDate} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="space-y-1.5 text-sm font-medium">Peso de saída (kg)<Input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button disabled={pending} onClick={() => start(async () => {
            const r = await removeFeedlotAnimalAction(id, date, weight);
            if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.message);
          })}>{pending ? "Salvando..." : "Confirmar saída"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CloseLotButton({ id, code, startDate, heads }: { id: string; code: string; startDate: string; heads: number }) {
  const [open, setOpen] = React.useState(false);
  const [date, setDate] = React.useState(todayISO());
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline"><Lock /> Encerrar lote</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Encerrar o lote {code}?</DialogTitle>
          <DialogDescription>Será registrada a saída dos {heads} animal(is) remanescentes na data informada e o curral ficará livre. Esta ação não pode ser desfeita pela interface.</DialogDescription></DialogHeader>
        <label className="space-y-1.5 text-sm font-medium">Data de encerramento<Input type="date" value={date} min={startDate} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="destructive" disabled={pending} onClick={() => start(async () => {
            const r = await closeFeedlotLotAction(id, date);
            if (r.ok) { toast.success(r.message); setOpen(false); router.refresh(); } else toast.error(r.message);
          })}>{pending ? "Encerrando..." : "Encerrar lote"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
