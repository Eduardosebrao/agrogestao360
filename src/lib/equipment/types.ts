/**
 * Camada de integração com equipamentos (balanças eletrônicas e leitores RFID).
 *
 * Desacoplada da interface e do banco: cada fabricante/protocolo implementa um
 * adaptador. No MVP existem apenas SIMULADORES; os adaptadores TCP/IP e
 * Bluetooth estão definidos como contratos e serão implementados quando
 * fabricantes, modelos e protocolos forem definidos e testados com equipamentos
 * reais (ver docs/INTEGRACOES.md).
 */
export type ConnectionType = "tcp_ip" | "bluetooth" | "serial" | "simulador";

export interface ScaleReading {
  weightKg: number;
  stable: boolean;          // balanças reportam estabilização do peso
  timestamp: string;        // ISO
  equipmentId?: string;
  raw?: string;             // quadro bruto recebido (para auditoria/diagnóstico)
}

export interface RfidReading {
  tag: string;              // ex.: ISO 11784/11785 FDX-B, 15 dígitos
  timestamp: string;
  equipmentId?: string;
  raw?: string;
}

export interface EquipmentConfig {
  id: string;
  name: string;
  connectionType: ConnectionType;
  address?: string | null;  // IP ou endereço Bluetooth
  port?: number | null;
  settings?: Record<string, unknown>;
}

type Unsubscribe = () => void;

export interface ScaleAdapter {
  readonly config: EquipmentConfig;
  readonly isSimulator: boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  /** Solicita/aguarda uma leitura estável. */
  readStable(timeoutMs?: number): Promise<ScaleReading>;
  onReading(cb: (r: ScaleReading) => void): Unsubscribe;
}

export interface RfidReaderAdapter {
  readonly config: EquipmentConfig;
  readonly isSimulator: boolean;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  readTag(timeoutMs?: number): Promise<RfidReading>;
  onTag(cb: (r: RfidReading) => void): Unsubscribe;
}

export class EquipmentNotImplementedError extends Error {
  constructor(kind: string) {
    super(`Integração ${kind} ainda não implementada: aguardando definição de fabricante, modelo e protocolo.`);
    this.name = "EquipmentNotImplementedError";
  }
}

/** Validação de leitura antes do registro (independe do equipamento). */
export function validateScaleReading(r: ScaleReading, limits: { minKg: number; maxKg: number }): string | null {
  if (!r.stable) return "Peso ainda não estabilizado na balança.";
  if (!Number.isFinite(r.weightKg)) return "Leitura de peso inválida.";
  if (r.weightKg < limits.minKg || r.weightKg > limits.maxKg) return `Peso fora da faixa permitida (${limits.minKg} a ${limits.maxKg} kg).`;
  return null;
}

/** Normaliza etiqueta RFID: remove separadores e converte para maiúsculas. */
export function normalizeRfid(tag: string): string {
  return tag.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
}
