import { describe, expect, it } from "vitest";
import { animalSchema, farmSchema, feedingSchema, lotSchema, penSchema, vaccinationSchema, weighingSchema } from "@/lib/validation/schemas";

const id = "8b1f9c1e-2a4b-4c3d-9e8f-1a2b3c4d5e6f";
const errorsOf = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => String(i.path[0]));

describe("US-005 fazenda", () => {
  it("exige nome, código e área > 0", () => {
    const r = farmSchema.safeParse({ code: "", name: "", total_area_ha: "0" });
    expect(errorsOf(r)).toEqual(expect.arrayContaining(["code", "name", "total_area_ha"]));
  });
  it("aceita área com vírgula e rejeita área plantada maior que total", () => {
    expect(farmSchema.safeParse({ code: "SH01", name: "Santa Helena", total_area_ha: "1.200,5" }).success).toBe(true);
    const r = farmSchema.safeParse({ code: "SH01", name: "Santa Helena", total_area_ha: "100", planted_area_ha: "150" });
    expect(errorsOf(r)).toContain("planted_area_ha");
  });
});

describe("US-006 animal", () => {
  const base = { farm_id: id, ear_tag: "SH-0001", sex: "M", category_id: id, entry_date: "2026-01-10", origin: "compra" };
  it("brinco, sexo e categoria obrigatórios; RFID opcional", () => {
    expect(animalSchema.safeParse(base).success).toBe(true);
    expect(animalSchema.safeParse({ ...base, rfid: "" }).success).toBe(true);
    const r = animalSchema.safeParse({ ...base, ear_tag: "", sex: "", category_id: "" });
    expect(errorsOf(r)).toEqual(expect.arrayContaining(["ear_tag", "sex", "category_id"]));
  });
  it("rejeita nascimento no futuro", () => {
    expect(animalSchema.safeParse({ ...base, birth_date: "2999-01-01" }).success).toBe(false);
  });
});

describe("US-009/011/014/016/019", () => {
  it("lote exige código e fazenda", () => {
    expect(errorsOf(lotSchema.safeParse({ code: "", farm_id: "" }))).toEqual(expect.arrayContaining(["code", "farm_id"]));
  });
  it("pesagem exige animal e peso positivo", () => {
    expect(weighingSchema.safeParse({ animal_id: id, weight_kg: "350,5", weighed_on: "2026-01-01" }).success).toBe(true);
    expect(errorsOf(weighingSchema.safeParse({ animal_id: "", weight_kg: "0", weighed_on: "2026-01-01" })))
      .toEqual(expect.arrayContaining(["animal_id", "weight_kg"]));
  });
  it("vacinação: vacina, animal, responsável e próxima dose posterior", () => {
    const ok = { farm_id: id, target_mode: "animal", product_id: id, animal_ids: [id], applied_at: "2026-02-01", responsible_name: "Dra. Ana" };
    expect(vaccinationSchema.safeParse({ ...ok, next_dose_date: "2026-08-01" }).success).toBe(true);
    expect(errorsOf(vaccinationSchema.safeParse({ ...ok, next_dose_date: "2026-01-01" }))).toContain("next_dose_date");
    expect(errorsOf(vaccinationSchema.safeParse({ ...ok, animal_ids: [] }))).toContain("animal_ids");
    expect(errorsOf(vaccinationSchema.safeParse({ ...ok, responsible_name: "" }))).toContain("responsible_name");
  });
  it("curral exige código e capacidade", () => {
    expect(errorsOf(penSchema.safeParse({ farm_id: id, code: "", capacity: "" }))).toEqual(expect.arrayContaining(["code", "capacity"]));
  });
  it("trato exige dieta, quantidade e data", () => {
    expect(errorsOf(feedingSchema.safeParse({ feedlot_lot_id: id, diet_id: "", quantity_kg: "", feeding_date: "" })))
      .toEqual(expect.arrayContaining(["diet_id", "quantity_kg", "feeding_date"]));
  });
});
