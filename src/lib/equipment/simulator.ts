import type { EquipmentConfig, RfidReaderAdapter, RfidReading, ScaleAdapter, ScaleReading } from "./types";

/**
 * SIMULADORES — usados exclusivamente para demonstração do fluxo.
 * Nenhuma leitura aqui provém de equipamento físico.
 */
type Listener<T> = (v: T) => void;

export class SimulatedScale implements ScaleAdapter {
  readonly isSimulator = true;
  private listeners = new Set<Listener<ScaleReading>>();
  constructor(readonly config: EquipmentConfig, private target: () => number, private random: () => number = Math.random) {}
  async connect() {}
  async disconnect() { this.listeners.clear(); }
  onReading(cb: Listener<ScaleReading>) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }

  /** Emite leituras instáveis oscilando até estabilizar no peso-alvo (±0,5%). */
  async readStable(): Promise<ScaleReading> {
    const final = Math.round(this.target() * (1 + (this.random() - 0.5) * 0.01) * 10) / 10;
    for (let i = 0; i < 5; i++) {
      const noise = (this.random() - 0.5) * final * 0.04 * (5 - i) / 5;
      this.emit({ weightKg: Math.round((final + noise) * 10) / 10, stable: false, timestamp: new Date().toISOString(), equipmentId: this.config.id });
      await new Promise((r) => setTimeout(r, 180));
    }
    const reading: ScaleReading = { weightKg: final, stable: true, timestamp: new Date().toISOString(), equipmentId: this.config.id, raw: `SIM:${final.toFixed(1)}kg:ST` };
    this.emit(reading);
    return reading;
  }
  private emit(r: ScaleReading) { this.listeners.forEach((l) => l(r)); }
}

export class SimulatedRfidReader implements RfidReaderAdapter {
  readonly isSimulator = true;
  private listeners = new Set<Listener<RfidReading>>();
  constructor(readonly config: EquipmentConfig, private nextTag: () => string) {}
  async connect() {}
  async disconnect() { this.listeners.clear(); }
  onTag(cb: Listener<RfidReading>) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
  async readTag(): Promise<RfidReading> {
    await new Promise((r) => setTimeout(r, 400));
    const tag = this.nextTag();
    const reading = { tag, timestamp: new Date().toISOString(), equipmentId: this.config.id, raw: `SIM:${tag}` };
    this.listeners.forEach((l) => l(reading));
    return reading;
  }
}
