"use client";
import * as React from "react";
import { FormShell, SubmitButton } from "@/components/app/form";
import { SharesEditor, type OwnerOption } from "@/components/app/shares-editor";
import { Label } from "@/components/ui/input";
import { setAnimalOwnersAction, setFarmOwnersAction } from "./actions";

type Share = { owner_id: string; share_pct: number };

/** EXT-05: participação dos sócios em uma fazenda. */
export function FarmOwnersForm({ farmId, owners, initial }: { farmId: string; owners: OwnerOption[]; initial: Share[] }) {
  return (
    <FormShell action={setFarmOwnersAction}>
      <input type="hidden" name="farm_id" value={farmId} />
      <SharesEditor owners={owners} initial={initial} />
      <div className="flex justify-end"><SubmitButton>Salvar sócios</SubmitButton></div>
    </FormShell>
  );
}

/**
 * EXT-05: sócios de um ou vários animais. "Seguir a fazenda" remove a
 * participação própria e o animal passa a pertencer aos sócios da fazenda.
 */
export function AnimalOwnersForm({
  animalIds, owners, initial, initialMode, back,
}: { animalIds: string[]; owners: OwnerOption[]; initial: Share[]; initialMode: "fazenda" | "proprio"; back: string }) {
  const [mode, setMode] = React.useState(initialMode);
  return (
    <FormShell action={setAnimalOwnersAction}>
      <input type="hidden" name="animal_ids" value={animalIds.join(",")} />
      <input type="hidden" name="back" value={back} />
      <fieldset className="space-y-2">
        <legend className="sr-only">Quem é dono destes animais</legend>
        <div className="flex items-start gap-2">
          <input type="radio" id="mode-fazenda" name="mode" value="fazenda" checked={mode === "fazenda"} onChange={() => setMode("fazenda")} className="mt-1 size-4 accent-primary" />
          <Label htmlFor="mode-fazenda" className="font-normal">
            <span className="font-medium">Seguir os sócios da fazenda</span>
            <span className="block text-sm text-muted-foreground">O animal pertence aos mesmos donos da fazenda onde está, na mesma proporção.</span>
          </Label>
        </div>
        <div className="flex items-start gap-2">
          <input type="radio" id="mode-proprio" name="mode" value="proprio" checked={mode === "proprio"} onChange={() => setMode("proprio")} className="mt-1 size-4 accent-primary" />
          <Label htmlFor="mode-proprio" className="font-normal">
            <span className="font-medium">Definir sócios próprios</span>
            <span className="block text-sm text-muted-foreground">Ex.: uma vaca que é 50% de um sócio e 50% de outro, diferente da fazenda.</span>
          </Label>
        </div>
      </fieldset>
      {mode === "proprio" && <div className="rounded-lg border p-4"><SharesEditor owners={owners} initial={initial} /></div>}
      <div className="flex justify-end">
        <SubmitButton>{animalIds.length > 1 ? `Aplicar a ${animalIds.length} animais` : "Salvar sócios do animal"}</SubmitButton>
      </div>
    </FormShell>
  );
}
