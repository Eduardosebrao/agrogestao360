/**
 * Integração de banco da EXT-04: exclusão de registros lançados por engano
 * (delete_record) e limpeza dos dados de uma fazenda (clear_farm_data).
 * Cada cenário roda em transação revertida.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, connect, count, DEMO, farmId, sqlError } from "./helpers";

let c: Client;
let SH01: string;

const one = async (sql: string, params: unknown[] = []) => (await c.query(sql, params)).rows[0]?.id as string;

beforeAll(async () => {
  c = await connect();
  SH01 = await farmId(c, "SH01");
});
afterAll(async () => c?.end());

describe("EXT-04 exclusão de registros", () => {
  it("somente proprietário e administrador da fazenda excluem; operador e gerente são bloqueados", async () => {
    const animal = await one("select id from animals where farm_id = $1 and deleted_at is null order by ear_tag limit 1", [SH01]);
    for (const u of ["operador", "gerente", "consulta"]) {
      await as(c, DEMO(u), async () => {
        expect(await sqlError(c, () => c.query("select delete_record('animal', $1)", [animal]))).toBe("42501");
      });
    }
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("select delete_record('animal', $1)", [animal]))).toBeNull();
    });
  });

  it("animal excluído some das telas junto com o histórico, fica na auditoria e libera o brinco", async () => {
    const a = (await c.query(
      `select a.id, a.ear_tag, a.lot_id, a.category_id, a.sex from animals a
        where a.farm_id = $1 and a.deleted_at is null and a.status = 'ativo'
          and exists (select 1 from weighings w where w.animal_id = a.id and w.deleted_at is null)
        order by a.ear_tag limit 1`, [SH01])).rows[0];
    await as(c, DEMO("proprietario"), async () => {
      const r = (await c.query("select delete_record('animal', $1) r", [a.id])).rows[0].r;
      expect(r.registro).toBe(1);
      expect(r.pesagens).toBeGreaterThan(0);
      expect(await count(c, "select count(*) from v_animals where id = $1", [a.id])).toBe(0);
      expect(await count(c, "select count(*) from weighings where animal_id = $1 and deleted_at is null", [a.id])).toBe(0);
      expect(await count(c, "select count(*) from audit_logs where table_name = 'animals' and record_id = $1 and action = 'SOFT_DELETE'", [a.id])).toBe(1);
      // o mesmo brinco pode ser cadastrado de novo
      await c.query("insert into animals (farm_id, ear_tag, sex, category_id) values ($1, $2, $3, $4)", [SH01, a.ear_tag, a.sex, a.category_id]);
      // excluir de novo informa que não existe
      expect(await sqlError(c, () => c.query("select delete_record('animal', $1)", [a.id]))).toBe("22023");
    });
  });

  it("pesagem excluída recalcula o último peso do animal", async () => {
    const w = (await c.query(
      `select w.id, w.animal_id from weighings w where w.farm_id = $1 and w.deleted_at is null
        and (select count(*) from weighings x where x.animal_id = w.animal_id and x.deleted_at is null) >= 2
        order by w.weighed_at desc limit 1`, [SH01])).rows[0];
    await as(c, DEMO("gerente"), async () => {
      await c.query("select delete_record('weighing', $1)", [w.id]);
      const last = (await c.query("select last_weighing_at from animals where id = $1", [w.animal_id])).rows[0].last_weighing_at;
      const expected = (await c.query("select max(weighed_at) m from weighings where animal_id = $1 and deleted_at is null", [w.animal_id])).rows[0].m;
      expect(new Date(last).getTime()).toBe(new Date(expected).getTime());
    });
  });

  it("lote com animais ativos e produto em uso não podem ser excluídos", async () => {
    const lot = await one(
      "select l.id from lots l where l.farm_id = $1 and l.deleted_at is null and exists (select 1 from animals a where a.lot_id = l.id and a.status = 'ativo' and a.deleted_at is null) limit 1", [SH01]);
    const product = await one(
      "select p.id from health_products p where exists (select 1 from vaccinations v where v.product_id = p.id and v.deleted_at is null) limit 1");
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("select delete_record('lot', $1)", [lot]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select delete_record('health_product', $1)", [product]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select delete_record('xyz', $1)", [lot]))).toBe("22023");
    });
  });

  it("lote de confinamento excluído leva junto os animais do lote e os tratos", async () => {
    const fl = await one(
      "select fl.id from feedlot_lots fl where fl.farm_id = $1 and fl.deleted_at is null and exists (select 1 from feedings f where f.feedlot_lot_id = fl.id) limit 1", [SH01]);
    await as(c, DEMO("admin.fazenda"), async () => {
      const r = (await c.query("select delete_record('feedlot_lot', $1) r", [fl])).rows[0].r;
      expect(r.tratos).toBeGreaterThan(0);
      expect(await count(c, "select count(*) from v_feedlot_lot_indicators where id = $1", [fl])).toBe(0);
      expect(await count(c, "select count(*) from feedlot_animals where feedlot_lot_id = $1 and deleted_at is null", [fl])).toBe(0);
    });
  });

  it("fazenda com dados exige limpeza antes; somente o proprietário exclui fazenda", async () => {
    await as(c, DEMO("admin.fazenda"), async () => {
      expect(await sqlError(c, () => c.query("select delete_record('farm', $1)", [SH01]))).not.toBeNull();
    });
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("select delete_record('farm', $1)", [SH01]))).toBe("22023");
    });
  });
});

describe("EXT-04 exclusão em lote", () => {
  it("exclui vários animais na mesma operação e desfaz tudo se um falhar", async () => {
    const ids = (await c.query("select id from animals where farm_id = $1 and deleted_at is null order by ear_tag limit 3", [SH01])).rows.map((r) => r.id as string);
    await as(c, DEMO("proprietario"), async () => {
      // um id inexistente faz a operação inteira falhar
      expect(await sqlError(c, () => c.query("select delete_records('animal', $1)", [[...ids, "00000000-0000-0000-0000-000000000000"]]))).toBe("22023");
      expect(await count(c, "select count(*) from animals where id = any($1) and deleted_at is null", [ids])).toBe(3);
      const r = (await c.query("select delete_records('animal', $1) r", [ids])).rows[0].r;
      expect(Number(r.registro)).toBe(3);
      expect(await count(c, "select count(*) from animals where id = any($1) and deleted_at is null", [ids])).toBe(0);
    });
  });
});

describe("EXT-04 limpar dados da fazenda", () => {
  it("exige o código da fazenda e o perfil de proprietário; limpa tudo e permite excluir a fazenda", async () => {
    await as(c, DEMO("admin.fazenda"), async () => {
      expect(await sqlError(c, () => c.query("select clear_farm_data($1, 'SH01')", [SH01]))).toBe("42501");
    });
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("select clear_farm_data($1, 'ERRADO')", [SH01]))).toBe("22023");
      const r = (await c.query("select clear_farm_data($1, 'sh01') r", [SH01])).rows[0].r;
      expect(r.animais).toBeGreaterThan(0);
      expect(r.pesagens).toBeGreaterThan(0);
      for (const t of ["animals", "lots", "weighings", "vaccinations", "pens", "feedlot_lots", "feedings"]) {
        expect(await count(c, `select count(*) from ${t} where farm_id = $1 and deleted_at is null`, [SH01])).toBe(0);
      }
      const d = (await c.query("select dashboard_summary($1) d", [SH01])).rows[0].d;
      expect(Number(d.total_animals)).toBe(0);
      // a fazenda continua existindo e agora pode ser excluída
      await c.query("select delete_record('farm', $1)", [SH01]);
      expect(await count(c, "select count(*) from farms where id = $1 and deleted_at is null", [SH01])).toBe(0);
    });
  });

  it("não alcança fazenda de outra empresa", async () => {
    await as(c, DEMO("proprietario.b"), async () => {
      expect(await sqlError(c, () => c.query("select clear_farm_data($1, 'SH01')", [SH01]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select delete_record('farm', $1)", [SH01]))).toBe("22023");
    });
  });
});
