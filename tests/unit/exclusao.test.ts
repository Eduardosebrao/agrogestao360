import { describe, expect, it } from "vitest";
import { deletionMessage, describeCounts, DELETABLE_ENTITIES, ENTITY_LABEL } from "@/lib/deletion";

describe("EXT-04 mensagens de exclusão", () => {
  it("lista apenas as contagens maiores que zero, no singular ou plural", () => {
    expect(describeCounts({ registro: 1, pesagens: 12, vacinacoes: 1, saidas: 0 })).toBe("12 pesagens e 1 vacinação");
    expect(describeCounts({ animais: 1500, lotes: 2, tratos: 3 })).toBe("1.500 animais, 2 lotes e 3 tratos");
    expect(describeCounts({ registro: 1 })).toBe("");
    expect(describeCounts(null)).toBe("");
  });

  it("usa o gênero correto e acrescenta os dependentes excluídos", () => {
    expect(deletionMessage("animal", { registro: 1 })).toBe("Animal excluído.");
    expect(deletionMessage("weighing", { registro: 1 })).toBe("Pesagem excluída.");
    expect(deletionMessage("diet", { registro: 1 })).toBe("Dieta excluída.");
    expect(deletionMessage("feedlot_lot", { registro: 1, tratos: 2, animais_no_lote: 1 }))
      .toBe("Lote de confinamento excluído. Também foram excluídos: 2 tratos e 1 animal do lote.");
  });

  it("todo tipo excluível tem rótulo em português", () => {
    for (const e of DELETABLE_ENTITIES) expect(ENTITY_LABEL[e]).toBeTruthy();
  });
});
