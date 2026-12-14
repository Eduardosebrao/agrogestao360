/**
 * Validações de negócio (frontend + server actions). O banco repete as regras
 * críticas via constraints/triggers — a validação aqui melhora a experiência.
 */
import { z } from "zod";
import { parseDecimal } from "@/lib/format";

const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const optText = (max = 500) =>
  z.preprocess(emptyToUndef, z.string().trim().max(max, `Máximo de ${max} caracteres.`).optional());

export const reqText = (label: string, min = 1, max = 150) =>
  z.string({ error: `${label} é obrigatório.` }).trim()
    .min(min, min <= 1 ? `${label} é obrigatório.` : `${label} deve ter ao menos ${min} caracteres.`)
    .max(max, `${label}: máximo de ${max} caracteres.`);

export const decimal = (label: string, opts: { min?: number; max?: number; gt?: number } = {}) =>
  z.preprocess(
    (v) => (v === undefined || v === null || String(v).trim() === "" ? undefined : parseDecimal(String(v)) ?? NaN),
    z.number({ error: `${label} é obrigatório.` })
      .refine((n) => !Number.isNaN(n), `${label}: valor numérico inválido.`)
      .refine((n) => opts.gt === undefined || n > opts.gt, `${label} deve ser maior que ${opts.gt}.`)
      .refine((n) => opts.min === undefined || n >= opts.min, `${label} deve ser no mínimo ${opts.min}.`)
      .refine((n) => opts.max === undefined || n <= opts.max, `${label} deve ser no máximo ${opts.max}.`),
  );

export const optDecimal = (label: string, opts: { min?: number; max?: number; gt?: number } = {}) =>
  z.preprocess(emptyToUndef, decimal(label, opts).optional());

export const isoDate = (label: string) =>
  z.string({ error: `${label} é obrigatória.` }).regex(/^\d{4}-\d{2}-\d{2}$/, `${label} inválida.`);

export const optIsoDate = (label: string) => z.preprocess(emptyToUndef, isoDate(label).optional());

export const uuid = (label: string) =>
  z.string({ error: `${label} é obrigatório.` }).uuid(`${label} é obrigatório.`);
export const optUuid = (label = "Registro") => z.preprocess(emptyToUndef, uuid(label).optional());

export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

const notFuture = (d: string) => d <= new Date(Date.now() + 86400000).toISOString().slice(0, 10);

// ----------------------------------------------------------------------------
// US-005 Fazendas
// ----------------------------------------------------------------------------
export const farmSchema = z
  .object({
    code: reqText("Código", 1, 20).regex(/^[A-Za-z0-9_-]+$/, "Código: use apenas letras, números, hífen ou sublinhado."),
    name: reqText("Nome", 2, 150),
    total_area_ha: decimal("Área total", { gt: 0, max: 10_000_000 }),
    planted_area_ha: optDecimal("Área plantada", { min: 0 }),
    city: optText(100),
    state: z.preprocess(emptyToUndef, z.string().trim().length(2, "UF deve ter 2 letras.").toUpperCase().optional()),
    notes: optText(1000),
    active: checkbox,
  })
  .refine((v) => (v.planted_area_ha ?? 0) <= v.total_area_ha, {
    path: ["planted_area_ha"], message: "A área plantada não pode ser maior que a área total.",
  });

// ----------------------------------------------------------------------------
// US-006/008 Animais
// ----------------------------------------------------------------------------
export const animalSchema = z.object({
  farm_id: uuid("Fazenda"),
  ear_tag: reqText("Brinco", 1, 30).regex(/^[A-Za-z0-9 ._/-]+$/, "Brinco: caracteres inválidos."),
  rfid: z.preprocess(emptyToUndef, z.string().trim().min(4, "RFID deve ter ao menos 4 caracteres.").max(64)
    .regex(/^[A-Za-z0-9]+$/, "RFID: use apenas letras e números.").optional()),
  name: optText(80),
  sex: z.enum(["M", "F"], { error: "Sexo é obrigatório." }),
  category_id: uuid("Categoria"),
  lot_id: optUuid("Lote"),
  breed: optText(60),
  coat: optText(60),
  birth_date: optIsoDate("Data de nascimento").refine((d) => !d || notFuture(d), "A data de nascimento não pode ser futura."),
  entry_date: isoDate("Data de entrada").refine(notFuture, "A data de entrada não pode ser futura."),
  origin: z.enum(["nascimento", "compra", "transferencia", "outro"]),
  notes: optText(1000),
  row_version: z.preprocess(emptyToUndef, z.coerce.number().int().optional()),
});

// ----------------------------------------------------------------------------
// US-009 Lotes
// ----------------------------------------------------------------------------
export const lotSchema = z.object({
  farm_id: uuid("Fazenda"),
  code: reqText("Código", 1, 30),
  name: optText(100),
  category_id: optUuid("Categoria"),
  description: optText(500),
  active: checkbox,
  row_version: z.preprocess(emptyToUndef, z.coerce.number().int().optional()),
});

// ----------------------------------------------------------------------------
// US-010 Movimentação
// ----------------------------------------------------------------------------
export const movementSchema = z.object({
  to_lot_id: uuid("Lote de destino"),
  movement_date: isoDate("Data").refine(notFuture, "A data não pode ser futura."),
  reason: optText(300),
  animal_ids: z.array(z.string().uuid()).min(1, "Selecione ao menos um animal."),
});

// ----------------------------------------------------------------------------
// US-011 Pesagem
// ----------------------------------------------------------------------------
export const weighingSchema = z.object({
  animal_id: uuid("Animal"),
  weight_kg: decimal("Peso", { gt: 0, max: 2000 }),
  weighed_on: isoDate("Data").refine(notFuture, "A data não pode ser futura."),
  notes: optText(300),
  client_request_id: optUuid(),
});

/** Pesagem em lote (EXT-02): vários animais, mesma data. */
export const bulkWeighingSchema = z.object({
  weighed_on: isoDate("Data").refine(notFuture, "A data não pode ser futura."),
  notes: optText(300),
  client_request_id: optUuid(),
  entries: z.array(z.object({ animal_id: z.string().uuid(), weight: decimal("Peso", { gt: 0, max: 2000 }) }))
    .min(1, "Informe o peso de ao menos um animal."),
});

// ----------------------------------------------------------------------------
// EXT-01 Saídas e mortes
// ----------------------------------------------------------------------------
export const EXIT_TYPES = ["venda", "morte", "perda", "transferencia", "outro"] as const;

export const exitSchema = z
  .object({
    exit_type: z.enum(EXIT_TYPES, { error: "Tipo de saída é obrigatório." }),
    exit_date: isoDate("Data da saída").refine(notFuture, "A data não pode ser futura."),
    cause: optText(200),
    destination: optText(200),
    notes: optText(500),
    client_request_id: optUuid(),
    animal_ids: z.array(z.string().uuid()).min(1, "Selecione ao menos um animal."),
    weights: z.array(optDecimal("Peso de saída", { gt: 0, max: 2000 })).default([]),
  })
  .refine((v) => !["morte", "perda"].includes(v.exit_type) || (v.cause?.length ?? 0) >= 2, {
    path: ["cause"], message: "Informe a causa.",
  });

// ----------------------------------------------------------------------------
// US-014/015 Sanidade
// ----------------------------------------------------------------------------
export const healthProductSchema = z.object({
  kind: z.enum(["vacina", "vermifugo"]),
  name: reqText("Nome", 2, 120),
  manufacturer: optText(120),
  target: optText(200),
  default_interval_days: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).max(3650).optional()),
  default_dose: optText(60),
  active: checkbox,
});

const healthBase = {
  farm_id: uuid("Fazenda"),
  target_mode: z.enum(["animal", "lote"]),
  animal_ids: z.array(z.string().uuid()).default([]),
  lot_id: optUuid("Lote"),
  product_id: uuid("Produto"),
  applied_at: isoDate("Data de aplicação").refine(notFuture, "A data não pode ser futura."),
  dose: optText(60),
  notes: optText(500),
};

export const vaccinationSchema = z
  .object({
    ...healthBase,
    product_batch: optText(60),
    responsible_name: reqText("Responsável", 2, 120),
    next_dose_date: optIsoDate("Próxima aplicação"),
  })
  .refine((v) => !v.next_dose_date || v.next_dose_date > v.applied_at, {
    path: ["next_dose_date"], message: "A próxima aplicação deve ser posterior à data de aplicação.",
  })
  .refine((v) => (v.target_mode === "animal" ? v.animal_ids.length > 0 : Boolean(v.lot_id)), {
    path: ["animal_ids"], message: "Selecione o animal ou o lote.",
  });

export const dewormingSchema = z
  .object({
    ...healthBase,
    responsible_name: optText(120),
    next_application_date: optIsoDate("Próxima aplicação"),
  })
  .refine((v) => !v.next_application_date || v.next_application_date > v.applied_at, {
    path: ["next_application_date"], message: "A próxima aplicação deve ser posterior à data de aplicação.",
  })
  .refine((v) => (v.target_mode === "animal" ? v.animal_ids.length > 0 : Boolean(v.lot_id)), {
    path: ["animal_ids"], message: "Selecione o animal ou o lote.",
  });

// ----------------------------------------------------------------------------
// US-016..019 Confinamento
// ----------------------------------------------------------------------------
export const penSchema = z.object({
  farm_id: uuid("Fazenda"),
  code: reqText("Código", 1, 20),
  name: optText(100),
  capacity: z.preprocess(emptyToUndef, z.coerce.number({ error: "Capacidade é obrigatória." })
    .int("Capacidade deve ser um número inteiro.").min(1, "Capacidade deve ser maior que zero.").max(10000)),
  area_m2: optDecimal("Área", { gt: 0 }),
  trough_length_m: optDecimal("Comprimento de cocho", { gt: 0 }),
  active: checkbox,
  row_version: z.preprocess(emptyToUndef, z.coerce.number().int().optional()),
});

export const dietSchema = z.object({
  code: reqText("Código", 1, 20),
  name: reqText("Nome", 2, 100),
  description: optText(500),
  dry_matter_pct: optDecimal("Matéria seca", { gt: 0, max: 100 }),
  cost_per_kg: optDecimal("Custo por kg", { min: 0 }),
  active: checkbox,
});

export const feedlotLotSchema = z
  .object({
    farm_id: uuid("Fazenda"),
    pen_id: uuid("Curral"),
    code: reqText("Código", 1, 30),
    start_date: isoDate("Data de início").refine(notFuture, "A data de início não pode ser futura."),
    expected_end_date: optIsoDate("Previsão de saída"),
    diet_id: optUuid("Dieta"),
    target_weight_kg: optDecimal("Peso alvo", { gt: 0, max: 2000 }),
    notes: optText(500),
  })
  .refine((v) => !v.expected_end_date || v.expected_end_date >= v.start_date, {
    path: ["expected_end_date"], message: "A previsão de saída deve ser posterior ao início.",
  });

export const feedlotEntrySchema = z.object({
  feedlot_lot_id: uuid("Lote de confinamento"),
  entry_date: isoDate("Data de entrada").refine(notFuture, "A data não pode ser futura."),
  entries: z.array(z.object({ animal_id: z.string().uuid(), weight: decimal("Peso de entrada", { gt: 0, max: 2000 }) }))
    .min(1, "Selecione ao menos um animal e informe o peso de entrada."),
});

export const feedingSchema = z.object({
  feedlot_lot_id: uuid("Lote de confinamento"),
  diet_id: uuid("Dieta"),
  feeding_date: isoDate("Data").refine(notFuture, "A data não pode ser futura."),
  meal_number: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).max(12).default(1)),
  quantity_kg: decimal("Quantidade", { gt: 0, max: 200000 }),
  leftover_kg: optDecimal("Sobra", { min: 0 }),
  notes: optText(300),
});

// ----------------------------------------------------------------------------
// Administração
// ----------------------------------------------------------------------------
export const passwordSchema = z.string().min(8, "A senha deve ter ao menos 8 caracteres.")
  .regex(/[A-Za-z]/, "A senha deve conter letras.").regex(/\d/, "A senha deve conter números.");

export const userCreateSchema = z.object({
  full_name: reqText("Nome", 2, 120),
  email: z.string().trim().toLowerCase().email("E-mail inválido."),
  password: passwordSchema,
  phone: optText(30),
  farm_ids: z.array(z.string().uuid()).min(1, "Vincule o usuário a ao menos uma fazenda."),
  role_code: z.enum(["farm_admin", "manager", "veterinarian", "field_operator", "viewer"], { error: "Perfil é obrigatório." }),
});

export const equipmentSchema = z.object({
  farm_id: uuid("Fazenda"),
  name: reqText("Nome", 2, 120),
  equipment_type: z.enum(["balanca", "leitor_rfid", "bastao_rfid"]),
  connection_type: z.enum(["tcp_ip", "bluetooth", "serial", "simulador"]),
  manufacturer: optText(80),
  model: optText(80),
  address: optText(120),
  port: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).max(65535).optional()),
  active: checkbox,
});

export const settingsSchema = z.object({
  peso_minimo_kg: decimal("Peso mínimo", { gt: 0, max: 500 }),
  peso_maximo_kg: decimal("Peso máximo", { gt: 0, max: 2000 }),
  alerta_dias_proxima_dose: z.coerce.number().int().min(1).max(180),
  gmd_meta_confinamento_kg: decimal("Meta de GMD", { gt: 0, max: 5 }),
}).refine((v) => v.peso_minimo_kg < v.peso_maximo_kg, { path: ["peso_maximo_kg"], message: "O peso máximo deve ser maior que o mínimo." });

// ----------------------------------------------------------------------------
// EXT-05 Sócios / proprietários
// ----------------------------------------------------------------------------
export const ownerSchema = z.object({
  name: reqText("Nome", 2, 150),
  document: z.preprocess(emptyToUndef, z.string().trim().min(3, "CPF/CNPJ inválido.").max(20, "CPF/CNPJ: máximo de 20 caracteres.").optional()),
  phone: optText(30),
  email: z.preprocess(emptyToUndef, z.string().trim().email("E-mail inválido.").max(150).optional()),
  notes: optText(1000),
  active: checkbox,
});
