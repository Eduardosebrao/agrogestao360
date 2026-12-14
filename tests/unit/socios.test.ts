import { describe, expect, it } from "vitest";
import { describeShares, parseShares, readSharesField, sumShares } from "@/lib/owners";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("EXT-05 participação dos sócios", () => {
  it("aceita soma 100% com vírgula e duas casas (33,33 + 66,67)", () => {
    const r = parseShares([{ owner_id: A, share_pct: "33,33" }, { owner_id: B, share_pct: "66,67" }]);
    expect(r).toEqual({ ok: true, shares: [{ owner_id: A, share_pct: 33.33 }, { owner_id: B, share_pct: 66.67 }] });
  });

  it("rejeita soma diferente de 100%", () => {
    const r = parseShares([{ owner_id: A, share_pct: "70" }, { owner_id: B, share_pct: "20" }]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("hoje: 90%");
  });

  it("rejeita sócio repetido, sócio não selecionado e percentuais inválidos", () => {
    expect(parseShares([{ owner_id: A, share_pct: "50" }, { owner_id: A, share_pct: "50" }]).ok).toBe(false);
    expect(parseShares([{ owner_id: "", share_pct: "100" }]).ok).toBe(false);
    expect(parseShares([{ owner_id: A, share_pct: "0" }, { owner_id: B, share_pct: "100" }]).ok).toBe(false);
    expect(parseShares([{ owner_id: A, share_pct: "33,333" }, { owner_id: B, share_pct: "66,667" }]).ok).toBe(false);
    expect(parseShares([{ owner_id: A, share_pct: "abc" }]).ok).toBe(false);
  });

  it("linhas em branco são ignoradas e lista vazia é válida", () => {
    expect(parseShares([{ owner_id: "", share_pct: "" }])).toEqual({ ok: true, shares: [] });
    expect(readSharesField("[]")).toEqual({ ok: true, shares: [] });
    expect(readSharesField("não é json").ok).toBe(false);
  });

  it("soma sem erro de arredondamento e descreve em pt-BR", () => {
    expect(sumShares([0.1, 0.2, 99.7])).toBe(100);
    expect(describeShares([{ owner_name: "Hermas Brandão", share_pct: 70 }, { owner_name: "Hermas Brandão Junior", share_pct: 30.5 }]))
      .toBe("Hermas Brandão 70% · Hermas Brandão Junior 30,5%");
  });
});
