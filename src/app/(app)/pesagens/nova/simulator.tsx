"use client";
import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, Circle, Loader2, Nfc, Scale, ShieldCheck, Save, Search, History, Link2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { SimulatedRfidReader, SimulatedScale } from "@/lib/equipment/simulator";
import { validateScaleReading, type ScaleReading } from "@/lib/equipment/types";
import { lookupAnimalByRfidAction, registerSimulatedWeighingAction, type AnimalLookup } from "../actions";
import { formatDate, formatGmd, formatKg, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

type Equip = { id: string; name: string; equipment_type: string; farm_id: string };
const STEPS = [
  { icon: Nfc, label: "Leitura RFID" }, { icon: Search, label: "Localizar animal" }, { icon: Scale, label: "Receber peso" },
  { icon: Link2, label: "Associar ao animal" }, { icon: ShieldCheck, label: "Validar" }, { icon: Save, label: "Registrar" },
  { icon: History, label: "Atualizar histórico" },
];

export function WeighingSimulator({
  equipment, rfidPool, limits,
}: {
  equipment: Equip[]; rfidPool: { rfid: string; farm_id: string }[]; limits: { minKg: number; maxKg: number };
}) {
  const scales = equipment.filter((e) => e.equipment_type === "balanca");
  const readers = equipment.filter((e) => e.equipment_type !== "balanca");
  const [scaleId, setScaleId] = React.useState(scales[0]?.id ?? "");
  const [step, setStep] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [tag, setTag] = React.useState("");
  const [animal, setAnimal] = React.useState<AnimalLookup | null>(null);
  const [live, setLive] = React.useState<ScaleReading | null>(null);
  const [reading, setReading] = React.useState<ScaleReading | null>(null);
  const [validation, setValidation] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<{ last_weight_kg: number; total_gain_kg: number; gmd_kg: number; weighings_count: number } | null>(null);
  const requestId = React.useRef(crypto.randomUUID());
  const scale = scales.find((s) => s.id === scaleId);

  const reset = () => {
    setStep(0); setTag(""); setAnimal(null); setLive(null); setReading(null); setValidation(null); setResult(null);
    requestId.current = crypto.randomUUID();
  };

  async function readRfid() {
    setBusy(true);
    const pool = rfidPool.filter((r) => !scale || r.farm_id === scale.farm_id);
    const reader = new SimulatedRfidReader(
      { id: readers[0]?.id ?? "sim", name: "Leitor simulado", connectionType: "simulador" },
      () => pool[Math.floor(Math.random() * pool.length)]?.rfid ?? "000000",
    );
    const r = await reader.readTag();
    setTag(r.tag);
    setBusy(false);
    setStep(1);
    await locate(r.tag);
  }

  async function locate(t = tag) {
    setBusy(true);
    const res = await lookupAnimalByRfidAction(t);
    setBusy(false);
    if (!res.ok || !res.animal) { toast.error(res.message); setStep(1); return; }
    setAnimal(res.animal);
    setStep(2);
  }

  async function readWeight() {
    if (!animal) return;
    setBusy(true);
    const days = daysSince(animal.last_weighing_at);
    const expected = Number(animal.last_weight_kg ?? 300) + Number(animal.gmd_kg ?? 0.6) * days;
    const sc = new SimulatedScale({ id: scaleId, name: scale?.name ?? "Balança simulada", connectionType: "simulador" }, () => expected);
    const off = sc.onReading(setLive);
    const r = await sc.readStable();
    off();
    setReading(r);
    setBusy(false);
    setStep(4); // peso associado ao animal
    const err = validateScaleReading(r, limits);
    setValidation(err);
    if (!err) setStep(5);
  }

  async function save() {
    if (!animal || !reading) return;
    setBusy(true);
    const res = await registerSimulatedWeighingAction({
      animalId: animal.id, weightKg: reading.weightKg, rfid: tag, equipmentId: scaleId || null, clientRequestId: requestId.current,
    });
    setBusy(false);
    if (!res.ok) { toast.error(res.message); return; }
    toast.success("Pesagem simulada registrada no histórico do animal.");
    setResult((res.data as { perf: typeof result }).perf);
    setStep(7);
  }

  return (
    <div className="space-y-5">
      <Alert variant="simulation">
        <ShieldCheck />
        <div>
          <p className="font-semibold">SIMULAÇÃO — nenhum equipamento físico conectado</p>
          <p>Este fluxo demonstra a integração com balança eletrônica e leitor RFID usando leituras simuladas. As pesagens ficam registradas com origem &quot;Simulador&quot;. A integração física (TCP/IP e Bluetooth) depende da definição de fabricante e protocolo e de testes com equipamentos reais.</p>
        </div>
      </Alert>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {STEPS.map((s, i) => {
          const done = step > i; const current = step === i;
          return (
            <li key={s.label} className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-xs", done && "border-success/40 bg-success/10", current && "border-primary bg-primary/5")}>
              {done ? <CheckCircle2 className="size-4 text-success" /> : current && busy ? <Loader2 className="size-4 animate-spin text-primary" /> : <Circle className="size-4 text-muted-foreground" />}
              <span className={cn("font-medium", !done && !current && "text-muted-foreground")}>{i + 1}. {s.label}</span>
            </li>
          );
        })}
      </ol>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-1 flex-col gap-1.5 text-xs font-medium text-muted-foreground">
              Balança (simulada)
              <NativeSelect value={scaleId} onChange={(e) => setScaleId(e.target.value)} disabled={step > 0}>
                {scales.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </NativeSelect>
            </label>
            <Button variant="ghost" onClick={reset}><RotateCcw /> Reiniciar</Button>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">1–2. Identificação RFID</p>
            <div className="flex gap-2">
              <Input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Etiqueta RFID" className="font-mono" disabled={step > 1} />
              <Button variant="outline" onClick={() => locate()} disabled={busy || !tag || step > 1}><Search /> Localizar</Button>
            </div>
            <Button onClick={readRfid} disabled={busy || step > 1} className="w-full"><Nfc /> Simular leitura de brinco RFID</Button>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold">3. Peso da balança</p>
            <div className="flex items-center justify-between rounded-lg bg-sidebar px-5 py-4 font-mono text-white">
              <span className="text-xs text-sidebar-muted">{live ? (live.stable ? "ESTÁVEL" : "ESTABILIZANDO...") : "AGUARDANDO"}</span>
              <span className={cn("text-3xl font-bold tabular-nums", live?.stable && "text-sidebar-primary")}>{live ? formatNumber(live.weightKg, 1, 1) : "---,-"} kg</span>
            </div>
            <Button onClick={readWeight} disabled={busy || step < 2 || step > 5} variant="secondary" className="w-full"><Scale /> Simular leitura da balança</Button>
          </div>
        </div>

        <div className="space-y-4 rounded-xl border p-5">
          <p className="text-sm font-semibold">Animal localizado</p>
          {animal ? (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Brinco</p><p className="text-lg font-semibold">{animal.ear_tag}</p></div>
              <div><p className="text-xs text-muted-foreground">RFID</p><p className="font-mono text-xs">{animal.rfid}</p></div>
              <div><p className="text-xs text-muted-foreground">Categoria / lote</p><p>{animal.category_name} · {animal.lot_code ?? "—"}</p></div>
              <div><p className="text-xs text-muted-foreground">Fazenda</p><p>{animal.farm_name}</p></div>
              <div><p className="text-xs text-muted-foreground">Último peso</p><p>{formatKg(animal.last_weight_kg)} em {formatDate(animal.last_weighing_at)}</p></div>
              <div><p className="text-xs text-muted-foreground">GMD histórico</p><p>{formatGmd(animal.gmd_kg)}</p></div>
            </div>
          ) : <p className="text-sm text-muted-foreground">Faça a leitura RFID para localizar o animal.</p>}

          {reading && animal && (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <p><strong>4. Associação:</strong> {formatKg(reading.weightKg)} → animal {animal.ear_tag}</p>
              <p className="mt-1"><strong>5. Validação:</strong>{" "}
                {validation ? <span className="text-destructive">{validation}</span> : <span className="text-success">OK — peso estável e dentro da faixa ({limits.minKg} a {limits.maxKg} kg)</span>}
              </p>
              {animal.last_weight_kg != null && (
                <p className="mt-1 text-muted-foreground">Variação desde a última pesagem: {formatKg(reading.weightKg - Number(animal.last_weight_kg))}</p>
              )}
            </div>
          )}

          <Button onClick={save} disabled={busy || step !== 5} className="w-full" size="lg"><Save /> 6. Registrar pesagem</Button>

          {result && animal && (
            <Alert variant="success">
              <CheckCircle2 />
              <div className="space-y-1">
                <p className="font-semibold">7. Histórico e indicadores atualizados</p>
                <p>Último peso: {formatKg(result.last_weight_kg)} · Ganho total: {formatKg(result.total_gain_kg)} · GMD: {formatGmd(result.gmd_kg)} · {result.weighings_count} pesagens</p>
                <div className="flex gap-3 pt-1">
                  <Link href={`/pecuaria/animais/${animal.id}`} className="font-medium underline">Ver ficha do animal</Link>
                  <button onClick={reset} className="font-medium underline cursor-pointer">Pesar próximo animal</button>
                </div>
              </div>
            </Alert>
          )}
          <p className="text-xs text-muted-foreground">Origem registrada: <Badge variant="simulation">Simulador (SIMULAÇÃO)</Badge></p>
        </div>
      </div>
    </div>
  );
}

/** Dias desde a última pesagem (mínimo 1; 30 quando não há pesagem). */
function daysSince(iso: string | null | undefined): number {
  if (!iso) return 30;
  return Math.max(1, (Date.now() - new Date(iso).getTime()) / 86400000);
}
