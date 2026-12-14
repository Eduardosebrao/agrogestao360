import { describe, expect, it } from "vitest";
import { csvDecimal, detectDelimiter, parseCsv, toCsv } from "@/lib/csv";
import { parseAnimalImport, parseBrDate, importTemplateRows } from "@/lib/import/animals";
import { bulkWeighingSchema, exitSchema } from "@/lib/validation/schemas";

const TODAY = "2026-12-14";
const id = "8b1f9c1e-2a4b-4c3d-9e8f-1a2b3c4d5e6f";

describe("CSV", () => {
  it("detecta separador e lê aspas, aspas escapadas, quebras de linha e BOM", () => {
    const text = '﻿brinco;obs\r\nA1;"texto; com ponto e vírgula"\r\nA2;"diz ""oi""\nnova linha"\r\n\r\n';
    expect(detectDelimiter(text)).toBe(";");
    expect(parseCsv(text)).toEqual([["brinco", "obs"], ["A1", "texto; com ponto e vírgula"], ["A2", 'diz "oi"\nnova linha']]);
    expect(detectDelimiter("a,b,c\n1,2,3")).toBe(",");
  });
  it("gera CSV com BOM, escapa separador e neutraliza fórmulas", () => {
    const out = toCsv([["a", "b"], ["x;y", "=SOMA(A1)"], [-5, null]]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toContain('"x;y"');
    expect(out).toContain("'=SOMA(A1)");
    expect(out).toContain("-5;");
    expect(parseCsv(out)[1]).toEqual(["x;y", "'=SOMA(A1)"]);
  });
  it("formata decimais com vírgula", () => {
    expect(csvDecimal(450)).toBe("450");
    expect(csvDecimal(100, 0)).toBe("100");
    expect(csvDecimal(312.5, 1)).toBe("312,5");
    expect(csvDecimal(null)).toBe("");
  });
});

describe("importação de animais", () => {
  it("converte datas DD/MM/AAAA e rejeita datas impossíveis", () => {
    expect(parseBrDate("15/03/2025")).toBe("2025-03-15");
    expect(parseBrDate("5-3-2025")).toBe("2025-03-05");
    expect(parseBrDate("2025-03-15")).toBe("2025-03-15");
    expect(parseBrDate("31/02/2025")).toBeNull();
    expect(parseBrDate("ontem")).toBeNull();
  });

  it("aceita cabeçalho com acentos/sinônimos, normaliza valores e ignora colunas desconhecidas", () => {
    const csv = [
      "Número do brinco;Sexo;Categoria;Lote;Data de nascimento;Peso (kg);Origem;Fazenda",
      "sh-1001;macho;Garrote;L01;15/03/2025;245,5;Compra;Santa Helena",
      "SH-1002;F;Novilha;;;;;",
    ].join("\n");
    const r = parseAnimalImport(csv, TODAY);
    expect(r.missingColumns).toEqual([]);
    expect(r.unknownColumns).toEqual(["Fazenda"]);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]).toMatchObject({ linha: 2, brinco: "SH-1001", sexo: "M", categoria: "Garrote", lote: "L01", nascimento: "2025-03-15", peso: 245.5, origem: "compra" });
    expect(r.rows[1]).toMatchObject({ linha: 3, brinco: "SH-1002", sexo: "F" });
    expect(r.rows[1].peso).toBeUndefined();
  });

  it("aponta colunas obrigatórias ausentes", () => {
    const r = parseAnimalImport("brinco;lote\nA1;L1", TODAY);
    expect(r.missingColumns).toEqual(["sexo", "categoria"]);
    expect(r.rows).toEqual([]);
  });

  it("valida cada linha e informa o número da linha do arquivo", () => {
    const csv = [
      "brinco;sexo;categoria;rfid;nascimento;entrada;peso;origem",
      "A1;M;Boi;;;;;",
      "a1;M;Boi;;;;;",          // brinco repetido (sem diferenciar caixa)
      ";X;;;;;;",               // brinco, sexo e categoria
      "A3;F;Vaca;12;31/02/2025;20/12/2026;3000;herança",
    ].join("\n");
    const r = parseAnimalImport(csv, TODAY);
    expect(r.rows.map((x) => x.brinco)).toEqual(["A1"]);
    const byLine = Object.fromEntries(r.errors.map((e) => [e.linha, e.message]));
    expect(byLine[3]).toMatch(/brinco repetido \(também na linha 2\)/);
    expect(byLine[4]).toMatch(/brinco é obrigatório.*sexo.*categoria é obrigatória/);
    expect(byLine[5]).toMatch(/RFID inválido/);
    expect(byLine[5]).toMatch(/nascimento inválida/);
    expect(byLine[5]).toMatch(/entrada futura/);
    expect(byLine[5]).toMatch(/peso inválido/);
    expect(byLine[5]).toMatch(/origem deve ser/);
  });

  it("o modelo para download é aceito pela própria importação", () => {
    const r = parseAnimalImport(toCsv(importTemplateRows()), TODAY);
    expect(r.missingColumns).toEqual([]);
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(1);
  });
});

describe("EXT-01/02 validações de formulário", () => {
  it("saída por morte exige causa; venda não", () => {
    const base = { exit_date: "2026-12-10", animal_ids: [id] };
    expect(exitSchema.safeParse({ ...base, exit_type: "morte" }).success).toBe(false);
    expect(exitSchema.safeParse({ ...base, exit_type: "morte", cause: "Raio" }).success).toBe(true);
    expect(exitSchema.safeParse({ ...base, exit_type: "venda" }).success).toBe(true);
    expect(exitSchema.safeParse({ ...base, exit_type: "venda", animal_ids: [] }).success).toBe(false);
    const w = exitSchema.safeParse({ ...base, exit_type: "venda", weights: ["512,5", ""] });
    expect(w.success && w.data.weights).toEqual([512.5, undefined]);
  });
  it("pesagem em lote converte vírgula e rejeita peso fora da faixa", () => {
    const ok = bulkWeighingSchema.safeParse({ weighed_on: "2026-12-14", entries: [{ animal_id: id, weight: "432,5" }] });
    expect(ok.success && ok.data.entries[0].weight).toBe(432.5);
    expect(bulkWeighingSchema.safeParse({ weighed_on: "2026-12-14", entries: [{ animal_id: id, weight: "0" }] }).success).toBe(false);
    expect(bulkWeighingSchema.safeParse({ weighed_on: "2026-12-14", entries: [] }).success).toBe(false);
  });
});
