import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { as, connect, count, DEMO, farmId, sqlError } from "./helpers";

let c: Client;
let SH01: string, BE02: string, SJ03: string;
let category: string;
let animalSH: string;
let totalA: number; // animais ativos da empresa A contados sem RLS (superusuário)

beforeAll(async () => {
  c = await connect();
  SH01 = await farmId(c, "SH01");
  BE02 = await farmId(c, "BE02");
  SJ03 = await farmId(c, "SJ03");
  category = (await c.query("select id from animal_categories where code = 'BOI' and tenant_id is null")).rows[0].id;
  totalA = await count(c, "select count(*) from animals where farm_id = any($1) and deleted_at is null and status = 'ativo'", [[SH01, BE02, SJ03]]);
  animalSH = (await c.query("select id from animals where farm_id = $1 and status = 'ativo' and deleted_at is null order by ear_tag limit 1", [SH01])).rows[0].id;
});
afterAll(async () => c?.end());

const newAnimal = (farm: string, tag: string) =>
  c.query("insert into animals (farm_id, ear_tag, sex, category_id) values ($1, $2, 'M', $3) returning id, tenant_id", [farm, tag, category]);

describe("isolamento entre empresas (multi-tenant)", () => {
  it("proprietário da empresa B não enxerga nenhum dado da empresa A", async () => {
    await as(c, DEMO("proprietario.b"), async () => {
      expect(await count(c, "select count(*) from farms where id = any($1)", [[SH01, BE02, SJ03]])).toBe(0);
      expect(await count(c, "select count(*) from animals where farm_id = any($1)", [[SH01, BE02, SJ03]])).toBe(0);
      expect(await count(c, "select count(*) from weighings where farm_id = $1", [SH01])).toBe(0);
      expect(await count(c, "select count(*) from vaccinations where farm_id = $1", [SH01])).toBe(0);
      expect(await count(c, "select count(*) from feedlot_lots where farm_id = $1", [SH01])).toBe(0);
      expect(await count(c, "select count(*) from audit_logs where farm_id = $1", [SH01])).toBe(0);
      expect(await count(c, "select count(*) from profiles where email like 'proprietario@%'")).toBe(0);
      expect(await count(c, "select count(*) from animals")).toBe(25); // apenas o próprio rebanho
    });
  });

  it("empresa B não consegue gravar, alterar nem usar funções sobre dados da empresa A", async () => {
    await as(c, DEMO("proprietario.b"), async () => {
      expect(await sqlError(c, () => newAnimal(SH01, "INVASOR-1"))).toBe("42501");
      const upd = await c.query("update animals set notes = 'x' where id = $1", [animalSH]);
      expect(upd.rowCount).toBe(0);
      expect(await sqlError(c, () => c.query("select set_active_farm($1)", [SH01]))).toBe("42501");
      expect(await sqlError(c, () => c.query("select register_weighing($1, 400)", [animalSH]))).not.toBeNull();
      // dashboard roda como security invoker: o RLS zera os dados da outra empresa
      const d = (await c.query("select dashboard_summary($1) as d", [SH01])).rows[0].d;
      expect(Number(d.total_farms)).toBe(0);
      expect(Number(d.total_animals)).toBe(0);
    });
  });

  it("dashboard consolidado da empresa A considera exatamente o rebanho da empresa A", async () => {
    expect(totalA).toBeGreaterThanOrEqual(500); // seed DEMO (+ animais criados pelos testes e2e)
    await as(c, DEMO("proprietario"), async () => {
      expect(await count(c, "select count(*) from animals where deleted_at is null and status = 'ativo'")).toBe(totalA);
      const r = await c.query("select dashboard_summary(null) as d");
      expect(Number(r.rows[0].d.total_farms)).toBe(3);
      expect(Number(r.rows[0].d.total_animals)).toBe(totalA);
    });
  });

  it("anônimo não acessa nenhuma tabela", async () => {
    await as(c, "anon", async () => {
      expect(await sqlError(c, () => c.query("select 1 from animals limit 1"))).toBe("42501");
      expect(await sqlError(c, () => c.query("select 1 from farms limit 1"))).toBe("42501");
      expect(await sqlError(c, () => c.query("select 1 from profiles limit 1"))).toBe("42501");
    });
  });

  it("admin da plataforma não lê o rebanho dos clientes", async () => {
    await as(c, DEMO("plataforma"), async () => {
      expect(await count(c, "select count(*) from animals")).toBe(0);
    });
  });
});

describe("permissões por perfil dentro da empresa", () => {
  it("usuário de consulta lê, mas não grava", async () => {
    await as(c, DEMO("consulta"), async () => {
      expect(await count(c, "select count(*) from animals where deleted_at is null and status = 'ativo'")).toBe(totalA);
      expect(await sqlError(c, () => newAnimal(SH01, "CONSULTA-1"))).toBe("42501");
      expect((await c.query("update animals set notes = 'x' where id = $1", [animalSH])).rowCount).toBe(0);
      expect(await sqlError(c, () => c.query("select register_weighing($1, 400)", [animalSH]))).toBe("42501");
    });
  });

  it("operador de campo vê só a fazenda autorizada e não cadastra fazenda nem vacina", async () => {
    await as(c, DEMO("operador"), async () => {
      expect(await count(c, "select count(*) from animals where farm_id <> $1", [SH01])).toBe(0);
      expect(await sqlError(c, () => newAnimal(BE02, "OPER-BE"))).toBe("42501");
      expect(await sqlError(c, () =>
        c.query("insert into farms (code, name, total_area_ha) values ('ZZ99', 'Fazenda X', 10)"))).toBe("42501");
      const product = (await c.query("select id from health_products where kind = 'vacina' limit 1")).rows[0].id;
      expect(await sqlError(c, () =>
        c.query("insert into vaccinations (farm_id, animal_id, product_id, responsible_name) values ($1, $2, $3, 'Teste')", [SH01, animalSH, product]))).toBe("42501");
      // mas pode cadastrar animal na sua fazenda
      expect(await sqlError(c, () => newAnimal(SH01, "OPER-OK-1"))).toBeNull();
    });
  });

  it("gerente não acessa fazenda à qual não está vinculado", async () => {
    await as(c, DEMO("gerente"), async () => {
      expect(await count(c, "select count(*) from animals where farm_id = $1", [BE02])).toBe(0);
      expect(await count(c, "select count(*) from farms")).toBe(2);
    });
  });
});

describe("regras de integridade", () => {
  it("brinco é único por fazenda, mas pode repetir em outra fazenda", async () => {
    await as(c, DEMO("proprietario"), async () => {
      expect(await sqlError(c, () => newAnimal(SH01, "TESTE-UNICO"))).toBeNull();
      expect(await sqlError(c, () => newAnimal(SH01, "teste-unico"))).toBe("23505");
      expect(await sqlError(c, () => newAnimal(BE02, "TESTE-UNICO"))).toBeNull();
    });
  });

  it("tenant é derivado da fazenda (não pode ser forjado)", async () => {
    await as(c, DEMO("proprietario"), async () => {
      const fake = (await c.query("select id from tenants where name like 'Pecuária Horizonte%'")).rows[0]?.id;
      // a consulta acima não enxerga o outro tenant; usamos um uuid qualquer
      const forged = fake ?? "00000000-0000-0000-0000-000000000001";
      const r = await c.query(
        "insert into animals (tenant_id, farm_id, ear_tag, sex, category_id) values ($1, $2, 'FORJADO-1', 'M', $3) returning tenant_id",
        [forged, SH01, category]);
      const real = (await c.query("select tenant_id from farms where id = $1", [SH01])).rows[0].tenant_id;
      expect(r.rows[0].tenant_id).toBe(real);
    });
  });

  it("row_version: atualização com versão antiga é rejeitada; versão correta incrementa e registra auditoria", async () => {
    await as(c, DEMO("proprietario"), async () => {
      const before = (await c.query("select row_version, sync_updated_at from animals where id = $1", [animalSH])).rows[0];
      expect(await sqlError(c, () =>
        c.query("update animals set notes = 'conflito', row_version = $2 where id = $1", [animalSH, before.row_version - 1]))).toBe("40001");
      const after = (await c.query(
        "update animals set notes = 'edição de teste', row_version = $2 where id = $1 returning row_version, sync_updated_at",
        [animalSH, before.row_version])).rows[0];
      expect(after.row_version).toBe(before.row_version + 1);
      expect(new Date(after.sync_updated_at).getTime()).toBeGreaterThanOrEqual(new Date(before.sync_updated_at).getTime());
      const audit = await c.query(
        "select action, changed_fields, user_id from audit_logs where table_name = 'animals' and record_id = $1 order by created_at desc limit 1", [animalSH]);
      expect(audit.rows[0].action).toBe("UPDATE");
      expect(JSON.stringify(audit.rows[0].changed_fields)).toContain("notes");
      expect(audit.rows[0].user_id).not.toBeNull();
    });
  });

  it("histórico de pesagens é preservado (peso não pode ser alterado nem apagado fisicamente)", async () => {
    await as(c, DEMO("proprietario"), async () => {
      const w = (await c.query("select id from weighings where farm_id = $1 and deleted_at is null limit 1", [SH01])).rows[0].id;
      expect(await sqlError(c, () => c.query("update weighings set weight_kg = weight_kg + 1 where id = $1", [w]))).not.toBeNull();
      expect((await c.query("delete from weighings where id = $1", [w])).rowCount).toBe(0);
    });
  });

  it("pesagem: valida faixa de peso e é idempotente por client_request_id", async () => {
    await as(c, DEMO("operador"), async () => {
      expect(await sqlError(c, () => c.query("select register_weighing($1, 5)", [animalSH]))).not.toBeNull();
      const req = "11111111-2222-4333-8444-555555555555";
      const a = await c.query("select register_weighing($1, 410, now(), 'manual', null, null, $2) as id", [animalSH, req]);
      const b = await c.query("select register_weighing($1, 410, now(), 'manual', null, null, $2) as id", [animalSH, req]);
      expect(JSON.stringify(a.rows[0].id)).toBe(JSON.stringify(b.rows[0].id));
      expect(Number((await c.query("select last_weight_kg from animals where id = $1", [animalSH])).rows[0].last_weight_kg)).toBe(410);
    });
  });

  it("capacidade do curral é respeitada na entrada do confinamento", async () => {
    await as(c, DEMO("proprietario"), async () => {
      const lot = (await c.query(
        "select l.id, p.capacity from feedlot_lots l join pens p on p.id = l.pen_id where l.code = 'CF-SH-2026-05'")).rows[0];
      const occ = await count(c, "select count(*) from feedlot_animals where feedlot_lot_id = $1 and exit_date is null", [lot.id]);
      const free = lot.capacity - occ;
      const candidates = (await c.query(
        `select a.id from animals a where a.farm_id = $1 and a.status = 'ativo' and a.deleted_at is null
           and not exists (select 1 from feedlot_animals fa where fa.animal_id = a.id and fa.exit_date is null)
         limit $2`, [SH01, free + 1])).rows.map((r) => r.id);
      expect(candidates.length).toBe(free + 1);
      const err = await sqlError(c, () => c.query(
        "select feedlot_add_animals($1, current_date, $2::uuid[], $3::numeric[])",
        [lot.id, candidates, candidates.map(() => 350)]));
      expect(err).not.toBeNull();
      expect(await count(c, "select count(*) from feedlot_animals where feedlot_lot_id = $1 and exit_date is null", [lot.id])).toBe(occ);
    });
  });
});
