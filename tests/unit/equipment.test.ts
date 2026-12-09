import { describe, expect, it } from "vitest";
import { normalizeRfid, validateScaleReading, EquipmentNotImplementedError } from "@/lib/equipment/types";
import { SimulatedScale } from "@/lib/equipment/simulator";
import { createScaleAdapter } from "@/lib/equipment/registry";

const limits = { minKg: 20, maxKg: 1500 };
const cfg = { id: "sim", name: "Balança simulada", connectionType: "simulador" as const };

describe("camada de equipamentos", () => {
  it("valida estabilidade e faixa de peso", () => {
    const ts = new Date().toISOString();
    expect(validateScaleReading({ weightKg: 400, stable: false, timestamp: ts }, limits)).toMatch(/estabilizado/);
    expect(validateScaleReading({ weightKg: 5, stable: true, timestamp: ts }, limits)).toMatch(/fora da faixa/);
    expect(validateScaleReading({ weightKg: 400, stable: true, timestamp: ts }, limits)).toBeNull();
  });
  it("normaliza RFID", () => {
    expect(normalizeRfid("982 000-123.456 abc")).toBe("982000123456ABC");
  });
  it("simulador emite leituras instáveis e termina estável perto do alvo", async () => {
    const sc = new SimulatedScale(cfg, () => 400, () => 0.5);
    const seen: boolean[] = [];
    sc.onReading((r) => seen.push(r.stable));
    const r = await sc.readStable();
    expect(r.stable).toBe(true);
    expect(r.weightKg).toBeCloseTo(400, 0);
    expect(seen.filter((s) => !s).length).toBeGreaterThan(0);
    expect(seen.at(-1)).toBe(true);
  });
  it("TCP/IP e Bluetooth não estão implementados (sem simular sucesso)", () => {
    expect(() => createScaleAdapter({ ...cfg, connectionType: "tcp_ip" })).toThrow(EquipmentNotImplementedError);
    expect(() => createScaleAdapter({ ...cfg, connectionType: "bluetooth" })).toThrow(EquipmentNotImplementedError);
  });
});
