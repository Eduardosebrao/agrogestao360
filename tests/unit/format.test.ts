import { describe, expect, it } from "vitest";
import { addDaysISO, formatBRL, formatDate, formatGmd, formatHa, formatKg, formatNumber, parseDecimal } from "@/lib/format";

const nbsp = (s: string) => s.replace(/ /g, " ");

describe("formatação pt-BR", () => {
  it("datas no padrão DD/MM/AAAA sem deslocar fuso de datas civis", () => {
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
    expect(formatDate("2026-03-01T02:00:00Z")).toBe("28/02/2026"); // 23h em Brasília
    expect(formatDate(null)).toBe("—");
  });
  it("números, peso, área, GMD e moeda", () => {
    expect(formatNumber(1234567)).toBe("1.234.567");
    expect(formatKg(452.35)).toBe("452,4 kg");
    expect(formatHa(1500.5)).toBe("1.500,5 ha");
    expect(formatGmd(1.2)).toBe("1,200 kg/dia");
    expect(nbsp(formatBRL(10.5))).toBe("R$ 10,50");
    expect(formatKg(undefined)).toBe("—");
  });
  it("interpreta decimais com vírgula", () => {
    expect(parseDecimal("1.234,56")).toBe(1234.56);
    expect(parseDecimal("12,5")).toBe(12.5);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
  });
  it("soma dias em datas ISO", () => {
    expect(addDaysISO("2026-02-27", 2)).toBe("2026-03-01");
  });
});
