/**
 * Integração de banco das extensões aprovadas em 14/12/2026:
 * EXT-01 saídas e mortes (+ mortalidade), EXT-02 operações em lote e importação,
 * EXT-03 agenda sanitária. Cada cenário roda em transação revertida.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, connect, count, DEMO, farmId, sqlError } from "./helpers";

let c: Client;
let SH01: string, BE02: string;

const activeAnimals = async (farm: string, n: number) =>
  (await c.query(
    `select a.id from animals a
      where a.farm_id = $1 and a.status = 'ativo' and a.deleted_at is null
        and not exists (select 1 from feedlot_animals fa where fa.animal_id = a.id and fa.exit_date is null and fa.deleted_at is null)
      order by a.ear_tag limit $2`, [farm, n])).rows.map((r) => r.id as string);

beforeAll(async () => {
  c = await connect();
  SH01 = await farmId(c, "SH01");
  BE02 = await farmId(c, "BE02");
});
afterAll(async () => c?.end());

describe("EXT-01 saídas e mortes", () => {
  it("registra morte em lote: animais ficam inativos, saem do rebanho e entram na mortalidade", async () => {
    const ids = await activeAnimals(SH01, 3);
    await as(c, DEMO("operador"), async () => {
      const before = (await c.query("select dashboard_summary($1) d", [SH01])).rows[0].d;
      const n = (await c.query("select register_exits($1, 'morte', current_date, 'Picada de cobra') n", [ids])).rows[0].n;
      expect(n).toBe(3);
      expect(await count(c, "select count(*) from animals where id = any($1) and status = 'morto'", [ids])).toBe(3);
      expect(await count(c, "select count(*) from v_animal_exits where animal_id = any($1) and exit_type = 'morte'", [ids])).toBe(3);
      const after = (await c.query("select dashboard_summary($1) d", [SH01])).rows[0].d;
      expect(Number(after.total_animals)).toBe(Number(before.total_animals) - 3);
      expect(after.mortality.available).toBe(true);
      expect(Number(after.mortality.deaths)).toBe(Number(before.mortality.deaths) + 3);
      expect(Number(after.mortality.rate_pct)).toBeGreaterThan(0);
      // a saída fica na auditoria
      expect(await count(c, "select count(*) from audit_logs where table_name = 'animal_exits' and action = 'INSERT' and farm_id = $1", [SH01])).toBeGreaterThanOrEqual(3);
    });
  });

  it("valida causa obrigatória para morte, animal já baixado e animais de fazendas diferentes", async () => {
    const [a1] = await activeAnimals(SH01, 1);
    const [b1] = await activeAnimals(BE02, 1);
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("select register_exits($1, 'morte', current_date)", [[a1]]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select register_exits($1, 'venda', current_date)", [[a1, b1]]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select register_exits($1, 'venda', current_date + 2)", [[a1]]))).toBe("22023");
      await c.query("select register_exits($1, 'venda', current_date, null, 'Frigorífico X', null, array[512.5])", [[a1]]);
      expect(await sqlError(c, () => c.query("select register_exits($1, 'venda', current_date)", [[a1]]))).toBe("22023");
      // animal vendido não pode mais ser pesado nem movimentado
      expect(await sqlError(c, () => c.query("select register_weighing($1, 400)", [a1]))).toBe("22023");
    });
  });

  it("é idempotente por client_request_id e o estorno reativa o animal", async () => {
    const ids = await activeAnimals(SH01, 2);
    await as(c, DEMO("gerente"), async () => {
      const req = "7b0f6a8e-2d55-4f43-9d3a-0c5f8f1b0a11";
      await c.query("select register_exits($1, 'perda', current_date, 'Desaparecimento', null, null, null, $2)", [ids, req]);
      const again = (await c.query("select register_exits($1, 'perda', current_date, 'Desaparecimento', null, null, null, $2) n", [ids, req])).rows[0].n;
      expect(again).toBe(2);
      expect(await count(c, "select count(*) from animal_exits where animal_id = any($1) and deleted_at is null", [ids])).toBe(2);
      const exitId = (await c.query("select id from animal_exits where animal_id = $1 and deleted_at is null", [ids[0]])).rows[0].id;
      await c.query("select cancel_exit($1)", [exitId]);
      expect((await c.query("select status from animals where id = $1", [ids[0]])).rows[0].status).toBe("ativo");
      expect(await sqlError(c, () => c.query("select cancel_exit($1)", [exitId]))).toBe("22023");
    });
  });

  it("saída encerra a permanência no confinamento e libera a vaga", async () => {
    const r = await c.query(
      `select fa.animal_id, fl.pen_id from feedlot_animals fa join feedlot_lots fl on fl.id = fa.feedlot_lot_id
        where fa.farm_id = $1 and fa.exit_date is null and fa.deleted_at is null limit 1`, [SH01]);
    if (!r.rowCount) return; // seed sem confinamento ativo nesta fazenda
    const { animal_id, pen_id } = r.rows[0];
    await as(c, DEMO("proprietario"), async () => {
      const before = Number((await c.query("select occupied from v_pen_occupancy where id = $1", [pen_id])).rows[0].occupied);
      await c.query("select register_exits($1, 'venda', current_date, null, 'Frigorífico', null, array[600])", [[animal_id]]);
      const after = Number((await c.query("select occupied from v_pen_occupancy where id = $1", [pen_id])).rows[0].occupied);
      expect(after).toBe(before - 1);
    });
  });

  it("perfil de consulta e outra empresa não registram saídas; RLS isola a listagem", async () => {
    const [a1] = await activeAnimals(SH01, 1);
    await as(c, DEMO("consulta"), async () => {
      expect(await sqlError(c, () => c.query("select register_exits($1, 'venda', current_date)", [[a1]]))).toBe("42501");
      expect(await sqlError(c, () => c.query(
        "insert into animal_exits (farm_id, animal_id, exit_type, exit_date) values ($1, $2, 'venda', current_date)", [SH01, a1]))).toBe("42501");
    });
    await as(c, DEMO("proprietario.b"), async () => {
      expect(await sqlError(c, () => c.query("select register_exits($1, 'venda', current_date)", [[a1]]))).toBe("22023");
      expect(await count(c, "select count(*) from animal_exits where farm_id = $1", [SH01])).toBe(0);
    });
  });
});

describe("EXT-02 operações em lote e importação", () => {
  it("pesagem em lote grava tudo ou nada e é idempotente", async () => {
    const ids = await activeAnimals(SH01, 3);
    await as(c, DEMO("operador"), async () => {
      const req = "1d2c3b4a-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
      const before = await count(c, "select count(*) from weighings where animal_id = any($1) and deleted_at is null", [ids]);
      // um peso fora da faixa cancela a operação inteira
      expect(await sqlError(c, () => c.query("select register_weighings($1, array[300, 310, 5000]::numeric[], now(), $2)", [ids, req]))).toBe("22023");
      expect(await count(c, "select count(*) from weighings where animal_id = any($1) and deleted_at is null", [ids])).toBe(before);
      await c.query("select register_weighings($1, array[300, 310.5, 320]::numeric[], now(), $2)", [ids, req]);
      await c.query("select register_weighings($1, array[300, 310.5, 320]::numeric[], now(), $2)", [ids, req]);
      expect(await count(c, "select count(*) from weighings where animal_id = any($1) and deleted_at is null", [ids])).toBe(before + 3);
      expect(Number((await c.query("select last_weight_kg from animals where id = $1", [ids[1]])).rows[0].last_weight_kg)).toBe(310.5);
    });
  });

  it("importação cria animais, lote e primeira pesagem; erro em uma linha desfaz tudo", async () => {
    const lot = (await c.query("select code from lots where farm_id = $1 and active and deleted_at is null limit 1", [SH01])).rows[0].code;
    const rows = [
      { linha: 2, brinco: "IMP-T-001", sexo: "M", categoria: "Garrote", lote: lot, peso: 245.5, nascimento: "2025-03-15", origem: "compra" },
      { linha: 3, brinco: "IMP-T-002", sexo: "F", categoria: "NOV", rfid: "IMPT0000002" },
    ];
    await as(c, DEMO("operador"), async () => {
      const n = (await c.query("select import_animals($1, $2::jsonb) n", [SH01, JSON.stringify(rows)])).rows[0].n;
      expect(n).toBe(2);
      const a = (await c.query("select id, lot_id, last_weight_kg, origin from animals where farm_id = $1 and ear_tag = 'IMP-T-001'", [SH01])).rows[0];
      expect(a.lot_id).not.toBeNull();
      expect(Number(a.last_weight_kg)).toBe(245.5);
      expect(a.origin).toBe("compra");
      expect(await count(c, "select count(*) from weighings where animal_id = $1 and source = 'importacao'", [a.id])).toBe(1);
    });
    await as(c, DEMO("operador"), async () => {
      const bad = [...rows.map((r) => ({ ...r, brinco: r.brinco + "X", rfid: undefined })),
        { linha: 4, brinco: "IMP-T-001X", sexo: "M", categoria: "Garrote" }];
      await c.query("savepoint s");
      await expect(c.query("select import_animals($1, $2::jsonb)", [SH01, JSON.stringify(bad)])).rejects.toThrow(/Linha 4/);
      await c.query("rollback to savepoint s");
      expect(await count(c, "select count(*) from animals where farm_id = $1 and ear_tag like 'IMP-T-00%X'", [SH01])).toBe(0);
      await c.query("savepoint s2");
      await expect(c.query("select import_animals($1, $2::jsonb)", [SH01, JSON.stringify([{ linha: 2, brinco: "IMP-T-9", sexo: "F", categoria: "Boi" }])]))
        .rejects.toThrow(/Linha 2: a categoria não é compatível/);
      await c.query("rollback to savepoint s2");
    });
  });

  it("importação respeita permissão e fazenda autorizada", async () => {
    const rows = JSON.stringify([{ linha: 2, brinco: "IMP-NEG-1", sexo: "M", categoria: "Boi" }]);
    await as(c, DEMO("consulta"), async () => {
      expect(await sqlError(c, () => c.query("select import_animals($1, $2::jsonb)", [SH01, rows]))).toBe("42501");
    });
    await as(c, DEMO("operador"), async () => {
      expect(await sqlError(c, () => c.query("select import_animals($1, $2::jsonb)", [BE02, rows]))).toBe("22023");
    });
  });
});

describe("EXT-03 agenda sanitária", () => {
  it("lista previsões pendentes e some quando a aplicação é registrada", async () => {
    const [animal] = await activeAnimals(SH01, 1);
    await as(c, DEMO("proprietario"), async () => {
      const product = (await c.query("select id from health_products where kind = 'vacina' and deleted_at is null limit 1")).rows[0].id;
      await c.query(
        `insert into vaccinations (farm_id, animal_id, product_id, applied_at, responsible_name, next_dose_date)
         values ($1, $2, $3, current_date - 170, 'Teste', current_date + 10)`, [SH01, animal, product]);
      const has = async () => (await c.query(
        "select count(*) from health_agenda($1) where product_id = $2 and due_date = current_date + 10 and $3 = any(animal_ids)",
        [SH01, product, animal])).rows[0].count;
      expect(Number(await has())).toBe(1);
      await c.query(
        `insert into vaccinations (farm_id, animal_id, product_id, applied_at, responsible_name)
         values ($1, $2, $3, current_date, 'Teste')`, [SH01, animal, product]);
      expect(Number(await has())).toBe(0);
    });
    await as(c, DEMO("proprietario.b"), async () => {
      expect(await count(c, "select count(*) from health_agenda($1)", [SH01])).toBe(0);
    });
  });
});
