import type { ZodError } from "zod";

export interface ActionState {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  redirectTo?: string;
  data?: unknown;
}

export const initialActionState: ActionState = {};

interface PgLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

/** Mensagens amigáveis para restrições conhecidas (nome do índice/constraint → texto). */
const CONSTRAINT_MESSAGES: Record<string, string> = {
  farms_tenant_code_uk: "Já existe uma fazenda com este código.",
  animals_farm_eartag_uk: "Já existe um animal com este brinco nesta fazenda.",
  animals_tenant_rfid_uk: "Este RFID já está associado a outro animal.",
  lots_farm_code_uk: "Já existe um lote com este código nesta fazenda.",
  pens_farm_code_uk: "Já existe um curral com este código nesta fazenda.",
  feedlot_lots_code_uk: "Já existe um lote de confinamento com este código nesta fazenda.",
  feedlot_lots_one_active_per_pen: "Este curral já possui um lote de confinamento ativo.",
  feedlot_animals_one_active: "O animal já está em um lote de confinamento ativo.",
  diets_code_uk: "Já existe uma dieta com este código.",
  health_products_name_uk: "Já existe um produto com este nome.",
  user_farms_uk: "O usuário já está vinculado a esta fazenda.",
  farms_planted_lte_total: "A área plantada não pode ser maior que a área total.",
  vaccinations_next_chk: "A próxima aplicação deve ser posterior à data de aplicação.",
  dewormings_next_chk: "A próxima aplicação deve ser posterior à data de aplicação.",
  animals_birth_chk: "A data de nascimento não pode ser futura.",
};

/** Converte erros do PostgREST/Postgres em mensagens claras em português. */
export function friendlyDbError(error: PgLikeError | null | undefined): string {
  if (!error) return "Erro inesperado.";
  const msg = error.message ?? "";
  for (const [constraint, text] of Object.entries(CONSTRAINT_MESSAGES)) {
    if (msg.includes(constraint) || error.details?.includes(constraint)) return text;
  }
  switch (error.code) {
    case "42501":
      // mensagens de negócio levantadas pelas funções já vêm em português
      return /permiss|não permitid|somente|você não/i.test(msg) ? msg : "Você não tem permissão para realizar esta operação.";
    case "23505":
      return "Registro duplicado: já existe um cadastro com estes dados.";
    case "23503":
      return "Registro relacionado inválido ou inexistente.";
    case "23514":
    case "22023":
    case "40001":
      return msg;
    case "PGRST116":
      return "Registro não encontrado ou sem permissão de acesso.";
    default:
      if (/row-level security/i.test(msg)) return "Você não tem permissão para realizar esta operação.";
      if (/[áéíóúãõç]/i.test(msg)) return msg; // mensagem de negócio em português
      console.error("[db-error]", error);
      return "Não foi possível concluir a operação. Tente novamente.";
  }
}

export function zodFieldErrors(error: ZodError): ActionState {
  return {
    ok: false,
    message: "Verifique os campos destacados.",
    fieldErrors: error.flatten().fieldErrors as Record<string, string[]>,
  };
}

export function formToObject(formData: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) obj[k] = v;
  return obj;
}
