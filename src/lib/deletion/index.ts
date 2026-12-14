/** EXT-04: tipos de registro que podem ser excluídos (espelha public.delete_record). */
export const DELETABLE_ENTITIES = [
  "animal", "lot", "weighing", "vaccination", "deworming", "movement",
  "pen", "feedlot_lot", "feeding", "diet", "health_product", "farm",
] as const;
export type DeletableEntity = (typeof DELETABLE_ENTITIES)[number];

export const ENTITY_LABEL: Record<DeletableEntity, string> = {
  animal: "Animal", lot: "Lote", weighing: "Pesagem", vaccination: "Vacinação", deworming: "Vermifugação",
  movement: "Movimentação", pen: "Curral", feedlot_lot: "Lote de confinamento", feeding: "Trato",
  diet: "Dieta", health_product: "Produto", farm: "Fazenda",
};

/** Nomes (singular, plural) das contagens devolvidas por delete_record / clear_farm_data. */
const COUNT_LABEL: Record<string, [string, string]> = {
  animais: ["animal", "animais"],
  lotes: ["lote", "lotes"],
  pesagens: ["pesagem", "pesagens"],
  vacinacoes: ["vacinação", "vacinações"],
  vermifugacoes: ["vermifugação", "vermifugações"],
  movimentacoes: ["movimentação", "movimentações"],
  confinamentos: ["entrada em confinamento", "entradas em confinamento"],
  animais_no_lote: ["animal do lote", "animais do lote"],
  saidas: ["saída", "saídas"],
  tratos: ["trato", "tratos"],
  currais: ["curral", "currais"],
  lotes_confinamento: ["lote de confinamento", "lotes de confinamento"],
  equipamentos: ["equipamento", "equipamentos"],
  vinculos: ["vínculo de usuário", "vínculos de usuário"],
};

/** Lista legível do que foi excluído, ex.: "12 pesagens e 2 vacinações". Ignora zeros e o próprio registro. */
export function describeCounts(result: Record<string, unknown> | null | undefined): string {
  const parts = Object.entries(result ?? {})
    .filter(([k, v]) => k !== "registro" && COUNT_LABEL[k] && Number(v) > 0)
    .map(([k, v]) => {
      const n = Number(v);
      return `${n.toLocaleString("pt-BR")} ${COUNT_LABEL[k][n === 1 ? 0 : 1]}`;
    });
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

const FEMININE = new Set<DeletableEntity>(["weighing", "vaccination", "deworming", "movement", "diet", "farm"]);

export function deletionMessage(entity: DeletableEntity, result: Record<string, unknown> | null | undefined): string {
  const extra = describeCounts(result);
  const base = `${ENTITY_LABEL[entity]} excluíd${FEMININE.has(entity) ? "a" : "o"}.`;
  return extra ? `${base} Também foram excluídos: ${extra}.` : base;
}
