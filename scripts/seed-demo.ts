/**
 * AgroGestão 360 — Carga do ambiente de DEMONSTRAÇÃO (dados fictícios).
 *
 * Uso:  npm run seed:demo            (cria se não existir)
 *       npm run seed:demo -- --reset (remove empresas DEMO e recria)
 *
 * Requer NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (.env.local).
 * Recusa-se a rodar contra empresas que não estejam marcadas como is_demo.
 * Todos os nomes, documentos e e-mails são fictícios.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";

// ---------------------------------------------------------------------------
// Ambiente
// ---------------------------------------------------------------------------
function loadEnv(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
loadEnv(".env.local");
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL || !SERVICE) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const RESET = process.argv.includes("--reset");
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "Demo@2026";
const DEMO_DOMAIN = "demo.agrogestao360.com.br";

const sb: SupabaseClient = createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

// ---------------------------------------------------------------------------
// Utilitários determinísticos
// ---------------------------------------------------------------------------
let seed = 360360;
function rnd() {
  // mulberry32
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a: number, b: number) => a + rnd() * (b - a);
const int = (a: number, b: number) => Math.floor(between(a, b + 1));
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const TODAY = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
const daysAgo = (n: number) => new Date(TODAY.getTime() - n * 86400000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const ts = (d: Date, hour = 8) => new Date(d.getTime() + hour * 3600000 + int(0, 50) * 60000).toISOString();
const diffDays = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / 86400000);

async function must<T>(p: PromiseLike<{ data: T; error: unknown }>, ctx: string): Promise<T> {
  const { data, error } = await p;
  if (error) { console.error(`Erro em ${ctx}:`, error); process.exit(1); }
  return data;
}
async function insertBatches(table: string, rows: Record<string, unknown>[], size = 500) {
  for (let i = 0; i < rows.length; i += size) {
    await must(sb.from(table).insert(rows.slice(i, i + size)), `insert ${table}`);
  }
}

// ---------------------------------------------------------------------------
// Reset seguro (somente empresas is_demo)
// ---------------------------------------------------------------------------
async function resetDemo() {
  const tenants = await must(sb.from("tenants").select("id,name,is_demo").eq("is_demo", true), "list tenants");
  if (!tenants?.length) return;
  const ids = tenants.map((t) => t.id);
  console.log(`Removendo ${ids.length} empresa(s) DEMO...`);
  const order = ["animal_owners", "farm_owners", "owners", "feedings", "feedlot_animals", "feedlot_lots", "pens", "diets", "vaccinations", "dewormings",
    "health_products", "weighings", "equipment", "animal_movements", "animal_exits", "animals", "lots", "animal_categories",
    "user_farms", "sync_operations", "sync_devices", "tenant_settings"];
  // perfis apontam para fazendas (active_farm_id)
  await must(sb.from("profiles").update({ active_farm_id: null }).in("tenant_id", ids), "clear active farm");
  for (const t of order) await must(sb.from(t).delete().in("tenant_id", ids), `delete ${t}`);
  const profiles = await must(sb.from("profiles").select("id").in("tenant_id", ids), "list profiles");
  for (const p of profiles ?? []) await sb.auth.admin.deleteUser(p.id);
  await must(sb.from("farms").delete().in("tenant_id", ids), "delete farms");
  await must(sb.from("audit_logs").delete().in("tenant_id", ids), "delete audit");
  await must(sb.from("tenants").delete().in("id", ids), "delete tenants");
  // admin de plataforma demo
  const { data: list } = await sb.auth.admin.listUsers({ perPage: 1000 });
  for (const u of list?.users ?? []) if (u.email?.endsWith("@" + DEMO_DOMAIN)) await sb.auth.admin.deleteUser(u.id);
}

async function createUser(email: string, fullName: string, appMeta: Record<string, unknown>) {
  const { data, error } = await sb.auth.admin.createUser({
    email, password: DEMO_PASSWORD, email_confirm: true,
    app_metadata: { ...appMeta, full_name: fullName }, user_metadata: { full_name: fullName },
  });
  if (error) { console.error("createUser", email, error); process.exit(1); }
  return data.user!.id;
}

// ---------------------------------------------------------------------------
// Dados de referência fictícios
// ---------------------------------------------------------------------------
const BREEDS = ["Nelore", "Nelore", "Nelore", "Angus x Nelore", "Brahman", "Senepol", "Tabapuã", "Guzerá"] as const;
const COATS = ["Branca", "Cinza", "Vermelha", "Preta", "Malhada"] as const;
const NAMES_F = ["Mimosa", "Estrela", "Pintada", "Serena", "Bonita", "Formosa", "Princesa", "Jóia", "Graúna", "Morena"];

type CatCode = "BEZ_M" | "BEZ_F" | "GAR" | "NOV" | "BOI" | "VACA" | "TOURO" | "BOI_G";
// faixa de idade (meses) e peso aproximado atual
const CAT_PROFILE: Record<CatCode, { sex: "M" | "F"; age: [number, number]; weight: [number, number]; gmd: [number, number] }> = {
  BEZ_M: { sex: "M", age: [3, 9], weight: [110, 220], gmd: [0.6, 0.9] },
  BEZ_F: { sex: "F", age: [3, 9], weight: [100, 200], gmd: [0.55, 0.85] },
  GAR:   { sex: "M", age: [10, 20], weight: [240, 360], gmd: [0.45, 0.75] },
  NOV:   { sex: "F", age: [10, 24], weight: [220, 340], gmd: [0.4, 0.65] },
  BOI:   { sex: "M", age: [20, 34], weight: [360, 480], gmd: [0.45, 0.8] },
  VACA:  { sex: "F", age: [36, 96], weight: [400, 520], gmd: [0.1, 0.3] },
  TOURO: { sex: "M", age: [36, 84], weight: [700, 900], gmd: [0.1, 0.3] },
  BOI_G: { sex: "M", age: [26, 38], weight: [480, 560], gmd: [0.6, 1.0] },
};

interface FarmSpec {
  code: string; name: string; city: string; state: string; area: number; planted: number; prefix: string;
  animals: number; lots: { code: string; name: string; cats: CatCode[] }[]; pens: number;
}
const FARMS: FarmSpec[] = [
  { code: "SH01", name: "Fazenda Santa Helena", city: "Rio Verde", state: "GO", area: 2450, planted: 1180, prefix: "SH",
    animals: 220, pens: 4, lots: [
      { code: "L01", name: "Recria machos", cats: ["GAR"] },
      { code: "L02", name: "Recria fêmeas", cats: ["NOV"] },
      { code: "L03", name: "Matrizes", cats: ["VACA", "TOURO"] },
      { code: "L04", name: "Engorda pasto", cats: ["BOI", "BOI_G"] },
      { code: "L05", name: "Bezerros desmama", cats: ["BEZ_M", "BEZ_F"] },
      { code: "L06", name: "Garrotes para confinamento", cats: ["GAR", "BOI"] },
    ] },
  { code: "BE02", name: "Fazenda Boa Esperança", city: "Campo Grande", state: "MS", area: 3820, planted: 940, prefix: "BE",
    animals: 170, pens: 2, lots: [
      { code: "L01", name: "Cria", cats: ["VACA", "BEZ_M", "BEZ_F", "TOURO"] },
      { code: "L02", name: "Recria", cats: ["GAR", "NOV"] },
      { code: "L03", name: "Terminação", cats: ["BOI", "BOI_G"] },
      { code: "L04", name: "Novilhas reposição", cats: ["NOV"] },
    ] },
  { code: "SJ03", name: "Fazenda São José do Cerrado", city: "Sorriso", state: "MT", area: 1680, planted: 1250, prefix: "SJ",
    animals: 110, pens: 0, lots: [
      { code: "L01", name: "Recria geral", cats: ["GAR", "NOV"] },
      { code: "L02", name: "Engorda", cats: ["BOI", "BOI_G"] },
      { code: "L03", name: "Vacas", cats: ["VACA", "TOURO", "BEZ_M", "BEZ_F"] },
    ] },
];

// ---------------------------------------------------------------------------
// Execução
// ---------------------------------------------------------------------------
async function main() {
  console.log(`Seed DEMO em ${URL}`);
  const existing = await must(sb.from("tenants").select("id").eq("is_demo", true), "check demo");
  if (existing?.length) {
    if (!RESET) { console.log("Dados DEMO já existem. Use --reset para recriar."); return; }
    await resetDemo();
  }

  const cats = await must(sb.from("animal_categories").select("id,code").is("tenant_id", null), "categories");
  const catId = Object.fromEntries((cats ?? []).map((c) => [c.code, c.id])) as Record<CatCode, string>;

  // --- Empresa principal -----------------------------------------------------
  const tenant = await must(sb.from("tenants").insert({
    name: "Agropecuária Vale Verde (DEMO)", legal_name: "Agropecuária Vale Verde Ltda. — DADOS FICTÍCIOS",
    document: "00.000.000/0001-00", is_demo: true,
  }).select("id").single(), "tenant");
  const tenantId = tenant!.id as string;

  // --- Usuários ---------------------------------------------------------------
  const ownerId = await createUser(`proprietario@${DEMO_DOMAIN}`, "Carlos Almeida (Proprietário)", { tenant_id: tenantId, tenant_role: "owner" });
  const farmAdminId = await createUser(`admin.fazenda@${DEMO_DOMAIN}`, "Juliana Ribeiro (Adm. Fazenda)", { tenant_id: tenantId });
  const managerId = await createUser(`gerente@${DEMO_DOMAIN}`, "Roberto Souza (Gerente)", { tenant_id: tenantId });
  const vetId = await createUser(`veterinario@${DEMO_DOMAIN}`, "Dra. Fernanda Lima (Veterinária)", { tenant_id: tenantId });
  const operatorId = await createUser(`operador@${DEMO_DOMAIN}`, "José Pereira (Operador)", { tenant_id: tenantId });
  const viewerId = await createUser(`consulta@${DEMO_DOMAIN}`, "Ana Martins (Consulta)", { tenant_id: tenantId });
  await createUser(`plataforma@${DEMO_DOMAIN}`, "Suporte AgroGestão (Adm. Plataforma)", { is_platform_admin: true });

  // --- Fazendas --------------------------------------------------------------
  const farmRows = FARMS.map((f) => ({
    tenant_id: tenantId, code: f.code, name: f.name, city: f.city, state: f.state,
    total_area_ha: f.area, planted_area_ha: f.planted, owner_name: "Carlos Almeida",
    notes: "Fazenda fictícia — ambiente de demonstração", created_by: ownerId,
  }));
  const farms = await must(sb.from("farms").insert(farmRows).select("id,code"), "farms");
  const farmId = Object.fromEntries(farms!.map((f) => [f.code, f.id])) as Record<string, string>;
  const [F1, F2, F3] = FARMS.map((f) => farmId[f.code]);

  await insertBatches("user_farms", [
    { tenant_id: tenantId, user_id: farmAdminId, farm_id: F1, role_code: "farm_admin" },
    { tenant_id: tenantId, user_id: farmAdminId, farm_id: F2, role_code: "farm_admin" },
    { tenant_id: tenantId, user_id: managerId, farm_id: F1, role_code: "manager" },
    { tenant_id: tenantId, user_id: managerId, farm_id: F3, role_code: "manager" },
    { tenant_id: tenantId, user_id: vetId, farm_id: F1, role_code: "veterinarian" },
    { tenant_id: tenantId, user_id: vetId, farm_id: F2, role_code: "veterinarian" },
    { tenant_id: tenantId, user_id: vetId, farm_id: F3, role_code: "veterinarian" },
    { tenant_id: tenantId, user_id: operatorId, farm_id: F1, role_code: "field_operator" },
    { tenant_id: tenantId, user_id: viewerId, farm_id: F1, role_code: "viewer" },
    { tenant_id: tenantId, user_id: viewerId, farm_id: F2, role_code: "viewer" },
    { tenant_id: tenantId, user_id: viewerId, farm_id: F3, role_code: "viewer" },
  ]);

  // --- Lotes -----------------------------------------------------------------
  const lotRows: Record<string, unknown>[] = [];
  for (const f of FARMS) for (const l of f.lots) {
    lotRows.push({ id: randomUUID(), tenant_id: tenantId, farm_id: farmId[f.code], code: l.code, name: l.name,
      category_id: l.cats.length === 1 ? catId[l.cats[0]] : null, description: `Lote de manejo — ${l.name}`, created_by: managerId });
  }
  // lote de "Quarentena/Entrada" por fazenda: origem de movimentações históricas
  for (const f of FARMS) {
    lotRows.push({ id: randomUUID(), tenant_id: tenantId, farm_id: farmId[f.code], code: "L00", name: "Entrada / quarentena",
      category_id: null, description: "Lote de recepção de animais", created_by: managerId });
  }
  await insertBatches("lots", lotRows);
  const lotByFarm = (fc: string) => lotRows.filter((l) => l.farm_id === farmId[fc]) as { id: string; code: string; name: string }[];

  // --- Equipamentos (simuladores) -------------------------------------------
  await insertBatches("equipment", FARMS.flatMap((f) => [
    { tenant_id: tenantId, farm_id: farmId[f.code], name: `Balança simulada — ${f.prefix} (SIMULAÇÃO)`, equipment_type: "balanca",
      connection_type: "simulador", is_simulator: true, manufacturer: "Simulador AgroGestão", model: "SIM-BAL-01" },
    { tenant_id: tenantId, farm_id: farmId[f.code], name: `Leitor RFID simulado — ${f.prefix} (SIMULAÇÃO)`, equipment_type: "leitor_rfid",
      connection_type: "simulador", is_simulator: true, manufacturer: "Simulador AgroGestão", model: "SIM-RFID-01" },
  ]));

  // --- Animais, pesagens, movimentações ----------------------------------------
  type AnimalGen = { id: string; farm: string; farmCode: string; cat: CatCode; sex: "M" | "F"; lotId: string; earTag: string;
    entry: Date; weights: { date: Date; kg: number }[] };
  const animals: AnimalGen[] = [];
  const animalRows: Record<string, unknown>[] = [];
  const weighRows: Record<string, unknown>[] = [];
  const moveRows: Record<string, unknown>[] = [];
  let rfidSeq = 100000;
  const pastureByAnimal = new Map<string, { date: Date; kg: number }[]>();
  const removeAfter = new Map<string, Date>(); // pesagens de pasto posteriores à entrada no confinamento são descartadas

  for (const f of FARMS) {
    const lots = lotByFarm(f.code);
    const entryLot = lots.find((l) => l.code === "L00")!;
    for (let i = 1; i <= f.animals; i++) {
      const lotSpec = f.lots[(i - 1) % f.lots.length];
      const lot = lots.find((l) => l.code === lotSpec.code)!;
      const cat = pick(lotSpec.cats);
      const prof = CAT_PROFILE[cat];
      const ageMonths = int(prof.age[0], prof.age[1]);
      const birth = daysAgo(Math.round(ageMonths * 30.4));
      const bought = ageMonths > 12 && rnd() < 0.35;
      const entry = bought ? daysAgo(int(120, Math.min(360, Math.round(ageMonths * 30.4) - 30))) : birth;
      const currentKg = between(prof.weight[0], prof.weight[1]);
      const gmd = between(prof.gmd[0], prof.gmd[1]);
      // histórico de pesagens: a cada ~75 dias, retrocedendo a partir de uma pesagem recente
      const weights: { date: Date; kg: number }[] = [];
      let d = daysAgo(int(3, 40));
      let kg = currentKg;
      const maxBack = diffDays(TODAY, entry) - 10;
      for (let k = 0; k < 6; k++) {
        if (diffDays(TODAY, d) > maxBack || diffDays(TODAY, d) > 365) break;
        weights.unshift({ date: d, kg: round(kg + between(-4, 4), 1) });
        const step = int(60, 95);
        d = new Date(d.getTime() - step * 86400000);
        kg = kg - gmd * step;
        if (kg < 35) break;
      }
      const id = randomUUID();
      const earTag = `${f.prefix}-${String(i).padStart(4, "0")}`;
      const hasRfid = rnd() < 0.75;
      animals.push({ id, farm: farmId[f.code], farmCode: f.code, cat, sex: prof.sex, lotId: lot.id, earTag, entry, weights });
      animalRows.push({
        id, tenant_id: tenantId, farm_id: farmId[f.code], ear_tag: earTag,
        rfid: hasRfid ? `982000${String(rfidSeq++).padStart(9, "0")}` : null,
        name: prof.sex === "F" && rnd() < 0.15 ? pick(NAMES_F) : null,
        sex: prof.sex, category_id: catId[cat], lot_id: lot.id, breed: pick(BREEDS), coat: pick(COATS),
        birth_date: iso(birth), entry_date: iso(entry), origin: bought ? "compra" : "nascimento",
        notes: null, created_by: operatorId, created_at: entry.toISOString(),
      });
      for (const w of weights) {
        pastureByAnimal.set(id, [...(pastureByAnimal.get(id) ?? []), { date: w.date, kg: w.kg }]);
        weighRows.push({ tenant_id: tenantId, farm_id: farmId[f.code], animal_id: id, lot_id: lot.id, weight_kg: w.kg,
          weighed_at: ts(w.date), source: "manual", created_by: operatorId, _pasture: true });
      }
      // animais comprados passaram pela quarentena e foram movidos ao lote atual
      if (bought) {
        const moveDate = new Date(entry.getTime() + int(10, 25) * 86400000);
        moveRows.push({ tenant_id: tenantId, farm_id: farmId[f.code], animal_id: id, from_lot_id: entryLot.id, to_lot_id: lot.id,
          movement_date: iso(moveDate > TODAY ? TODAY : moveDate), reason: "Fim da quarentena", created_by: managerId });
      } else if (rnd() < 0.25 && lots.length > 2) {
        const other = pick(lots.filter((l) => l.id !== lot.id && l.code !== "L00"));
        moveRows.push({ tenant_id: tenantId, farm_id: farmId[f.code], animal_id: id, from_lot_id: other.id, to_lot_id: lot.id,
          movement_date: iso(daysAgo(int(30, 200))), reason: pick(["Apartação por categoria", "Ajuste de lotação", "Desmama", "Manejo de pastagem"]), created_by: managerId });
      }
    }
  }
  console.log(`Inserindo ${animalRows.length} animais...`);
  await insertBatches("animals", animalRows);
  console.log(`Inserindo ${moveRows.length} movimentações...`);
  await insertBatches("animal_movements", moveRows);

  // --- Sanidade ----------------------------------------------------------------
  const products = await must(sb.from("health_products").insert([
    { tenant_id: tenantId, kind: "vacina", name: "Vacina Clostridioses Polivalente", manufacturer: "Laboratório Fictício A", target: "Clostridioses", default_interval_days: 365, default_dose: "5 mL SC" },
    { tenant_id: tenantId, kind: "vacina", name: "Vacina Raiva Bovina", manufacturer: "Laboratório Fictício B", target: "Raiva", default_interval_days: 365, default_dose: "2 mL IM" },
    { tenant_id: tenantId, kind: "vacina", name: "Vacina Brucelose B19", manufacturer: "Laboratório Fictício A", target: "Brucelose (fêmeas 3 a 8 meses)", default_interval_days: null, default_dose: "2 mL SC" },
    { tenant_id: tenantId, kind: "vacina", name: "Vacina Reprodutiva IBR/BVD/Lepto", manufacturer: "Laboratório Fictício C", target: "IBR, BVD e Leptospirose", default_interval_days: 180, default_dose: "5 mL IM" },
    { tenant_id: tenantId, kind: "vermifugo", name: "Ivermectina 1%", manufacturer: "Laboratório Fictício B", target: "Ivermectina", default_interval_days: 90, default_dose: "1 mL/50 kg" },
    { tenant_id: tenantId, kind: "vermifugo", name: "Doramectina 1%", manufacturer: "Laboratório Fictício C", target: "Doramectina", default_interval_days: 120, default_dose: "1 mL/50 kg" },
    { tenant_id: tenantId, kind: "vermifugo", name: "Albendazol 10%", manufacturer: "Laboratório Fictício A", target: "Albendazol", default_interval_days: 90, default_dose: "1 mL/40 kg" },
  ]).select("id,name,kind,default_interval_days"), "health_products");
  const prod = (name: string) => products!.find((p) => p.name.includes(name))!;
  const vacRows: Record<string, unknown>[] = [];
  const dewRows: Record<string, unknown>[] = [];
  const responsible = ["Dra. Fernanda Lima", "Dra. Fernanda Lima", "Roberto Souza", "José Pereira"];
  for (const a of animals) {
    const ageDays = diffDays(TODAY, a.entry);
    // Campanha de clostridioses (há ~5 meses) e raiva (há ~2 meses) para animais presentes
    if (ageDays > 160 && rnd() < 0.85) {
      const d = daysAgo(int(140, 170));
      vacRows.push({ tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, product_id: prod("Clostridioses").id, applied_at: iso(d),
        dose: "5 mL SC", product_batch: `CL${int(1000, 9999)}`, responsible_name: pick(responsible), responsible_user_id: vetId,
        next_dose_date: iso(new Date(d.getTime() + 365 * 86400000)), created_by: vetId });
    }
    if (ageDays > 70 && rnd() < 0.6) {
      const d = daysAgo(int(50, 70));
      vacRows.push({ tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, product_id: prod("Raiva").id, applied_at: iso(d),
        dose: "2 mL IM", product_batch: `RV${int(1000, 9999)}`, responsible_name: pick(responsible), responsible_user_id: vetId,
        next_dose_date: iso(new Date(d.getTime() + 365 * 86400000)), created_by: vetId });
    }
    if (a.cat === "VACA" && rnd() < 0.7) {
      const d = daysAgo(int(150, 175));
      vacRows.push({ tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, product_id: prod("IBR").id, applied_at: iso(d),
        dose: "5 mL IM", product_batch: `RP${int(1000, 9999)}`, responsible_name: "Dra. Fernanda Lima", responsible_user_id: vetId,
        next_dose_date: iso(new Date(d.getTime() + 180 * 86400000)), created_by: vetId });
    }
    if (a.cat === "BEZ_F" && rnd() < 0.8) {
      const d = daysAgo(int(10, 60));
      vacRows.push({ tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, product_id: prod("Brucelose").id, applied_at: iso(d),
        dose: "2 mL SC", product_batch: `BR${int(1000, 9999)}`, responsible_name: "Dra. Fernanda Lima", responsible_user_id: vetId,
        next_dose_date: null, notes: "Dose única", created_by: vetId });
    }
    // Vermifugação: 1 ou 2 aplicações no ano
    if (ageDays > 100 && rnd() < 0.8) {
      const p = pick([prod("Ivermectina"), prod("Doramectina"), prod("Albendazol")]);
      const d = daysAgo(int(95, 200));
      dewRows.push({ tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, product_id: p.id, applied_at: iso(d), dose: "Conforme peso",
        responsible_name: pick(responsible), responsible_user_id: vetId,
        next_application_date: iso(new Date(d.getTime() + (p.default_interval_days ?? 90) * 86400000)), created_by: vetId });
      if (rnd() < 0.5) {
        const d2 = daysAgo(int(5, 40));
        dewRows.push({ tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, product_id: p.id, applied_at: iso(d2), dose: "Conforme peso",
          responsible_name: pick(responsible), responsible_user_id: vetId,
          next_application_date: iso(new Date(d2.getTime() + (p.default_interval_days ?? 90) * 86400000)), created_by: vetId });
      }
    }
  }
  console.log(`Inserindo ${vacRows.length} vacinações e ${dewRows.length} vermifugações...`);
  await insertBatches("vaccinations", vacRows);
  await insertBatches("dewormings", dewRows);

  // --- Confinamento ------------------------------------------------------------
  const diets = await must(sb.from("diets").insert([
    { tenant_id: tenantId, code: "ADAPT", name: "Adaptação", description: "Dieta de adaptação (60% volumoso)", dry_matter_pct: 55, cost_per_kg: 0.62 },
    { tenant_id: tenantId, code: "CRESC", name: "Crescimento", description: "Dieta intermediária (40% volumoso)", dry_matter_pct: 60, cost_per_kg: 0.78 },
    { tenant_id: tenantId, code: "TERM", name: "Terminação", description: "Dieta de terminação (20% volumoso)", dry_matter_pct: 65, cost_per_kg: 0.95 },
  ]).select("id,code"), "diets");
  const dietId = (c: string) => diets!.find((d) => d.code === c)!.id as string;

  const penRows: Record<string, unknown>[] = [];
  for (const f of FARMS) for (let p = 1; p <= f.pens; p++) {
    penRows.push({ id: randomUUID(), tenant_id: tenantId, farm_id: farmId[f.code], code: `C${String(p).padStart(2, "0")}`,
      name: `Curral ${p}`, capacity: pick([60, 80, 100, 120]), area_m2: pick([1200, 1600, 2000, 2400]), trough_length_m: pick([30, 40, 50]) });
  }
  // garante capacidade suficiente nos currais que receberão lotes
  penRows[0].capacity = 60; penRows[1].capacity = 40; penRows[2].capacity = 40; penRows[4].capacity = 50;
  await insertBatches("pens", penRows);

  const feedlotPlans = [
    { farm: "SH01", pen: penRows[2], code: "CF-SH-2026-02", start: 200, heads: 25, status: "encerrado", end: 100, diet: "TERM", target: 550 },
    { farm: "SH01", pen: penRows[0], code: "CF-SH-2026-04", start: 68, heads: 50, status: "ativo", diet: "TERM", target: 560 },
    { farm: "SH01", pen: penRows[1], code: "CF-SH-2026-05", start: 26, heads: 25, status: "ativo", diet: "ADAPT", target: 540 },
    { farm: "BE02", pen: penRows[4], code: "CF-BE-2026-03", start: 45, heads: 42, status: "ativo", diet: "CRESC", target: 530 },
  ] as const;

  const used = new Set<string>();
  const faRows: Record<string, unknown>[] = [];
  const feedRows: Record<string, unknown>[] = [];
  for (const plan of feedlotPlans) {
    const start = daysAgo(plan.start);
    const end = "end" in plan ? daysAgo(plan.end) : null;
    const lotId = randomUUID();
    await must(sb.from("feedlot_lots").insert({
      id: lotId, tenant_id: tenantId, farm_id: farmId[plan.farm], pen_id: plan.pen.id, code: plan.code,
      start_date: iso(start), expected_end_date: iso(new Date(start.getTime() + 100 * 86400000)),
      end_date: end ? iso(end) : null, status: plan.status, diet_id: dietId(plan.diet), target_weight_kg: plan.target,
      notes: "Lote fictício de demonstração", created_by: managerId,
    }), "feedlot_lot");
    // machos aptos (boi/garrote) da fazenda, entrados antes do início do lote
    const candidates = animals.filter((a) => a.farmCode === plan.farm && (a.cat === "BOI" || a.cat === "GAR" || a.cat === "BOI_G")
      && !used.has(a.id) && a.entry < start);
    const chosen = candidates.slice(0, plan.heads);
    for (const a of chosen) {
      used.add(a.id);
      const entryDate = new Date(start.getTime() + int(0, 2) * 86400000);
      const before = (pastureByAnimal.get(a.id) ?? []).filter((w) => w.date < entryDate);
      const lastBefore = before[before.length - 1];
      const entryKg = lastBefore
        ? round(Math.min(470, Math.max(330, lastBefore.kg + 0.5 * diffDays(entryDate, lastBefore.date))), 1)
        : round(between(360, 430), 1);
      removeAfter.set(a.id, entryDate);
      const exitDate = end;
      const gmd = between(1.25, 1.75);
      const lastDay = exitDate ?? daysAgo(int(1, 6));
      const totalDays = diffDays(lastDay, entryDate);
      const exitKg = round(entryKg + gmd * totalDays, 1);
      faRows.push({ tenant_id: tenantId, farm_id: farmId[plan.farm], feedlot_lot_id: lotId, animal_id: a.id, entry_date: iso(entryDate),
        entry_weight_kg: entryKg, exit_date: exitDate ? iso(exitDate) : null, exit_weight_kg: exitDate ? exitKg : null, created_by: operatorId });
      // pesagens no confinamento: entrada, intermediárias a cada ~28 dias, última
      weighRows.push({ tenant_id: tenantId, farm_id: farmId[plan.farm], animal_id: a.id, weight_kg: entryKg, weighed_at: ts(entryDate),
        source: "entrada_confinamento", notes: `Entrada no lote de confinamento ${plan.code}`, created_by: operatorId });
      for (let dd = 28; dd < totalDays - 5; dd += 28) {
        weighRows.push({ tenant_id: tenantId, farm_id: farmId[plan.farm], animal_id: a.id,
          weight_kg: round(entryKg + gmd * dd + between(-5, 5), 1), weighed_at: ts(new Date(entryDate.getTime() + dd * 86400000)),
          source: "manual", created_by: operatorId });
      }
      if (totalDays > 5) {
        weighRows.push({ tenant_id: tenantId, farm_id: farmId[plan.farm], animal_id: a.id, weight_kg: exitKg, weighed_at: ts(lastDay, 7),
          source: exitDate ? "manual" : "simulador", notes: exitDate ? "Saída do confinamento" : "Pesagem via simulador (SIMULAÇÃO)", created_by: operatorId });
      }
    }
    // trato: 2 tratos por dia, ~2,3% do PV em MN/2 por trato
    const lastFeed = end ?? daysAgo(0);
    for (let day = 0; day <= diffDays(lastFeed, start); day++) {
      const date = new Date(start.getTime() + day * 86400000);
      const heads = faRows.filter((r) => r.feedlot_lot_id === lotId && (r.entry_date as string) <= iso(date)
        && (!r.exit_date || (r.exit_date as string) > iso(date))).length;
      if (heads === 0) continue;
      const diet = day < 14 ? "ADAPT" : day < 35 && plan.diet !== "ADAPT" ? "CRESC" : plan.diet;
      const perHead = (day < 14 ? 7.5 : 10.5) + between(-0.6, 0.8);
      for (const meal of [1, 2]) {
        feedRows.push({ tenant_id: tenantId, farm_id: farmId[plan.farm], feedlot_lot_id: lotId, diet_id: dietId(diet),
          feeding_date: iso(date), meal_number: meal, quantity_kg: round((perHead * heads) / 2, 1), head_count: heads, created_by: operatorId });
      }
    }
  }
  const finalWeighings = weighRows.filter((w) => {
    const cut = removeAfter.get(w.animal_id as string);
    return !cut || !w._pasture || new Date(w.weighed_at as string) < cut;
  }).map(({ _pasture, ...rest }) => { void _pasture; return rest; });
  console.log(`Inserindo ${finalWeighings.length} pesagens...`);
  await insertBatches("weighings", finalWeighings);
  // feedlot_animals: lote encerrado — inserir como ativo e depois aplicar saída? O trigger só valida ativos.
  console.log(`Inserindo ${faRows.length} entradas em confinamento e ${feedRows.length} tratos...`);
  // para lotes encerrados, o trigger de capacidade exige lote ativo; inserimos antes de encerrar
  const closed = feedlotPlans.filter((p) => p.status === "encerrado").map((p) => p.code);
  if (closed.length) {
    await must(sb.from("feedlot_lots").update({ status: "ativo", end_date: null }).in("code", closed).eq("tenant_id", tenantId), "reopen");
  }
  await insertBatches("feedlot_animals", faRows);
  await insertBatches("feedings", feedRows);
  for (const p of feedlotPlans) if (p.status === "encerrado") {
    await must(sb.from("feedlot_lots").update({ status: "encerrado", end_date: iso(daysAgo(p.end)) })
      .eq("code", p.code).eq("tenant_id", tenantId), "close");
  }

  // --- Sócios / proprietários (EXT-05) ------------------------------------------
  const owners = await must(sb.from("owners").insert([
    { tenant_id: tenantId, name: "Carlos Almeida", document: "000.000.001-91", created_by: ownerId },
    { tenant_id: tenantId, name: "Mariana Almeida", created_by: ownerId },
    { tenant_id: tenantId, name: "Paulo Nogueira", phone: "(64) 99999-0000", notes: "Sócio em parte das matrizes", created_by: ownerId },
  ]).select("id,name"), "owners");
  const ownerOf = Object.fromEntries(owners!.map((o) => [o.name, o.id])) as Record<string, string>;
  const farmShares: [string, string, number][] = [
    [F1, "Carlos Almeida", 100], [F2, "Carlos Almeida", 60], [F2, "Mariana Almeida", 40], [F3, "Carlos Almeida", 100],
  ];
  for (const f of [F1, F2, F3]) {
    await insertBatches("farm_owners", farmShares.filter(([id]) => id === f)
      .map(([farm_id, name, share_pct]) => ({ tenant_id: tenantId, farm_id, owner_id: ownerOf[name], share_pct, created_by: ownerId })));
  }
  // 12 vacas da primeira fazenda são 50% do Paulo Nogueira
  const sharedCows = animals.filter((a) => a.farm === F1 && a.cat === "VACA").slice(0, 12);
  await insertBatches("animal_owners", sharedCows.flatMap((a) => ["Carlos Almeida", "Paulo Nogueira"].map((name) => ({
    tenant_id: tenantId, farm_id: a.farm, animal_id: a.id, owner_id: ownerOf[name], share_pct: 50, created_by: ownerId,
  }))));

  // --- Segunda empresa (para demonstrar isolamento multi-tenant) -----------------
  const tenantB = await must(sb.from("tenants").insert({ name: "Pecuária Horizonte (DEMO B)", legal_name: "Empresa fictícia B", is_demo: true })
    .select("id").single(), "tenantB");
  const ownerB = await createUser(`proprietario.b@${DEMO_DOMAIN}`, "Marcos Teixeira (Proprietário — Empresa B)", { tenant_id: tenantB!.id, tenant_role: "owner" });
  const farmB = await must(sb.from("farms").insert({ tenant_id: tenantB!.id, code: "HZ01", name: "Fazenda Horizonte", city: "Uberaba", state: "MG",
    total_area_ha: 980, planted_area_ha: 300, created_by: ownerB }).select("id").single(), "farmB");
  const lotB = await must(sb.from("lots").insert({ tenant_id: tenantB!.id, farm_id: farmB!.id, code: "L01", name: "Recria" }).select("id").single(), "lotB");
  await insertBatches("animals", Array.from({ length: 25 }, (_, i) => ({
    tenant_id: tenantB!.id, farm_id: farmB!.id, ear_tag: `HZ-${String(i + 1).padStart(4, "0")}`, sex: i % 2 ? "M" : "F",
    category_id: i % 2 ? catId.GAR : catId.NOV, lot_id: lotB!.id, breed: "Nelore", entry_date: iso(daysAgo(200)),
    birth_date: iso(daysAgo(450)), origin: "nascimento",
  })));

  console.log("\nSeed concluído. Usuários de demonstração (senha: " + DEMO_PASSWORD + "):");
  for (const u of ["proprietario", "admin.fazenda", "gerente", "veterinario", "operador", "consulta", "plataforma", "proprietario.b"]) {
    console.log(`  ${u}@${DEMO_DOMAIN}`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
