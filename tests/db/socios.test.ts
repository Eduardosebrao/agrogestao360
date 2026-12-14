/**
 * Integração de banco da EXT-05: sócios/proprietários e participação (%) em
 * fazendas e animais. Cada cenário roda em transação revertida. Como a soma de
 * 100% é verificada no fim da transação (trigger adiado), os testes usam
 * `set constraints all immediate` para forçar a verificação antes do ROLLBACK.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, connect, count, DEMO, farmId, sqlError } from "./helpers";

let c: Client;
let SH01: string, BE02: string, SJ03: string;
const owner = async (name: string) =>
  (await c.query("select o.id from owners o join tenants t on t.id = o.tenant_id where o.name = $1 and t.is_demo", [name])).rows[0].id as string;
const shares = (...s: [string, number][]) => JSON.stringify(s.map(([owner_id, share_pct]) => ({ owner_id, share_pct })));
const immediate = () => c.query("set constraints all immediate");

beforeAll(async () => {
  c = await connect();
  [SH01, BE02, SJ03] = await Promise.all(["SH01", "BE02", "SJ03"].map((f) => farmId(c, f)));
});
afterAll(async () => c?.end());

describe("EXT-05 sócios das fazendas", () => {
  it("define sócios da fazenda com soma 100% e mantém auditoria", async () => {
    const [carlos, mariana] = [await owner("Carlos Almeida"), await owner("Mariana Almeida")];
    await as(c, DEMO("proprietario"), async () => {
      await c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 70], [mariana, 30])]);
      await immediate();
      const rows = (await c.query("select owner_id, share_pct::float pct from farm_owners where farm_id = $1 and deleted_at is null order by pct desc", [SH01])).rows;
      expect(rows).toEqual([{ owner_id: carlos, pct: 70 }, { owner_id: mariana, pct: 30 }]);
      expect(await count(c, "select count(*) from audit_logs where table_name = 'farm_owners' and new_data->>'farm_id' = $1", [SH01])).toBeGreaterThan(0);
    });
  });

  it("rejeita soma diferente de 100%, sócio repetido e percentual inválido", async () => {
    const [carlos, mariana] = [await owner("Carlos Almeida"), await owner("Mariana Almeida")];
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 70], [mariana, 20])]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 50], [carlos, 50])]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 0], [mariana, 100])]))).toBe("22023");
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 33.333], [mariana, 66.667])]))).toBe("22023");
    });
  });

  it("gravação direta que deixa a soma diferente de 100% é barrada pelo banco", async () => {
    const mariana = await owner("Mariana Almeida");
    await as(c, DEMO("proprietario"), async () => {
      await c.query("insert into farm_owners (farm_id, owner_id, share_pct) values ($1, $2, 10)", [SH01, mariana]);
      expect(await sqlError(c, immediate)).toBe("23514");
    });
  });

  it("somente proprietário e administrador da fazenda definem sócios; demais perfis apenas consultam", async () => {
    const carlos = await owner("Carlos Almeida");
    for (const u of ["gerente", "operador", "consulta"]) {
      await as(c, DEMO(u), async () => {
        expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 100])]))).toBe("42501");
        expect(await count(c, "select count(*) from farm_owners where farm_id = $1", [SH01])).toBeGreaterThan(0);
      });
    }
    await as(c, DEMO("admin.fazenda"), async () => {
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SH01, shares([carlos, 100])]))).toBeNull();
      // fazenda sem vínculo: não encontrada
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [SJ03, shares([carlos, 100])]))).toBe("22023");
    });
  });

  it("isolamento entre empresas: sócios de outra empresa não aparecem nem podem ser usados", async () => {
    const carlos = await owner("Carlos Almeida");
    await as(c, DEMO("proprietario.b"), async () => {
      expect(await count(c, "select count(*) from owners where id = $1", [carlos])).toBe(0);
      expect(await count(c, "select count(*) from farm_owners")).toBe(0);
      const hz = (await c.query("select id from farms where code = 'HZ01'")).rows[0].id;
      expect(await sqlError(c, () => c.query("select set_farm_owners($1, $2::jsonb)", [hz, shares([carlos, 100])]))).toBe("22023");
    });
    await as(c, "anon", async () => {
      expect(await sqlError(c, () => c.query("select * from owners"))).toBe("42501");
    });
  });
});

describe("EXT-05 sócios dos animais", () => {
  it("animal sem participação própria segue os sócios da fazenda", async () => {
    await as(c, DEMO("proprietario"), async () => {
      const r = (await c.query(
        `select v.owner_name, v.share_pct::float pct, v.source from v_animal_owners v
          where v.animal_id = (select a.id from animals a where a.farm_id = $1 and a.deleted_at is null
                                 and not exists (select 1 from animal_owners ao where ao.animal_id = a.id and ao.deleted_at is null) limit 1)
          order by pct desc`, [BE02])).rows;
      expect(r).toEqual([{ owner_name: "Carlos Almeida", pct: 60, source: "fazenda" }, { owner_name: "Mariana Almeida", pct: 40, source: "fazenda" }]);
    });
  });

  it("define sócios de vários animais de uma vez, filtra por sócio e volta ao padrão da fazenda", async () => {
    const [carlos, paulo] = [await owner("Carlos Almeida"), await owner("Paulo Nogueira")];
    const ids = (await c.query(
      `select a.id from animals a where a.farm_id = $1 and a.deleted_at is null and a.status = 'ativo'
          and not exists (select 1 from animal_owners ao where ao.animal_id = a.id and ao.deleted_at is null)
        order by a.ear_tag limit 5`, [SH01])).rows.map((r) => r.id);
    await as(c, DEMO("proprietario"), async () => {
      const before = await count(c, "select count(*) from v_animals where $1 = any(owner_ids)", [paulo]);
      expect((await c.query("select set_animal_owners($1::uuid[], $2::jsonb) n", [ids, shares([carlos, 50], [paulo, 50])])).rows[0].n).toBe(5);
      await immediate();
      expect(await count(c, "select count(*) from v_animals where $1 = any(owner_ids)", [paulo])).toBe(before + 5);
      expect(await count(c, "select count(*) from v_animal_owners where animal_id = any($1) and source = 'animal'", [ids])).toBe(10);
      const s = (await c.query("select animals, equivalent_heads::float h from owner_summary($1::uuid[]) where owner_id = $2", [[SH01], paulo])).rows[0];
      expect(s.animals).toBe(before + 5);
      expect(s.h).toBe((before + 5) / 2);
      // lista vazia: volta a seguir a fazenda
      await c.query("select set_animal_owners($1::uuid[], '[]'::jsonb)", [ids.slice(0, 2)]);
      await immediate();
      expect(await count(c, "select count(*) from v_animal_owners where animal_id = any($1) and source = 'fazenda'", [ids.slice(0, 2)])).toBe(2);
    });
  });

  it("operador não define sócios de animais", async () => {
    const carlos = await owner("Carlos Almeida");
    const id = (await c.query("select id from animals where farm_id = $1 and deleted_at is null limit 1", [SH01])).rows[0].id;
    await as(c, DEMO("operador"), async () => {
      expect(await sqlError(c, () => c.query("select set_animal_owners($1::uuid[], $2::jsonb)", [[id], shares([carlos, 100])]))).toBe("42501");
    });
  });

  it("sócio com participação não pode ser excluído; animal excluído leva junto a participação", async () => {
    const paulo = await owner("Paulo Nogueira");
    const animal = (await c.query("select animal_id id from animal_owners where owner_id = $1 and deleted_at is null limit 1", [paulo])).rows[0].id;
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => c.query("update owners set deleted_at = now() where id = $1", [paulo]))).toBe("22023");
      await c.query("select delete_record('animal', $1)", [animal]);
      await immediate();
      expect(await count(c, "select count(*) from animal_owners where animal_id = $1 and deleted_at is null", [animal])).toBe(0);
    });
  });
});
