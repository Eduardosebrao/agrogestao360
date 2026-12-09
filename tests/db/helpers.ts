/**
 * Helpers dos testes de integração de banco (RLS). Conectam no Postgres local
 * do Supabase (porta 54322) e simulam um usuário autenticado exatamente como o
 * PostgREST faz: `set local role authenticated` + `request.jwt.claims`.
 * Cada cenário roda em transação e termina com ROLLBACK: o banco não é alterado.
 */
import { Client } from "pg";

export const DATABASE_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
export const DEMO = (u: string) => `${u}@demo.agrogestao360.com.br`;

export async function connect() {
  const c = new Client({ connectionString: DATABASE_URL });
  await c.connect();
  return c;
}

const ids = new Map<string, string>();
export async function userId(c: Client, email: string) {
  if (!ids.has(email)) {
    const r = await c.query("select id from auth.users where email = $1", [email]);
    if (!r.rowCount) throw new Error(`Usuário de demonstração ausente: ${email}. Rode npm run seed:demo.`);
    ids.set(email, r.rows[0].id);
  }
  return ids.get(email)!;
}

export async function farmId(c: Client, code: string, tenantName = "Agropecuária Vale Verde (DEMO)") {
  const r = await c.query("select f.id from farms f join tenants t on t.id = f.tenant_id where f.code = $1 and t.name = $2", [code, tenantName]);
  return r.rows[0].id as string;
}

/** Executa `fn` como o usuário informado (ou anon) dentro de uma transação revertida ao final. */
export async function as<T>(c: Client, who: string | "anon", fn: () => Promise<T>): Promise<T> {
  const sub = who === "anon" ? null : await userId(c, who);
  await c.query("begin");
  try {
    if (sub) {
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub, role: "authenticated" })]);
      await c.query("set local role authenticated");
    } else {
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
      await c.query("set local role anon");
    }
    return await fn();
  } finally {
    await c.query("rollback");
  }
}

/** Retorna o código SQLSTATE do erro lançado por `fn` (ou null se não falhar). */
export async function sqlError(c: Client, fn: () => Promise<unknown>): Promise<string | null> {
  await c.query("savepoint t");
  try {
    await fn();
    await c.query("release savepoint t");
    return null;
  } catch (e) {
    await c.query("rollback to savepoint t");
    return (e as { code?: string }).code ?? "unknown";
  }
}

export const count = async (c: Client, sql: string, params: unknown[] = []) =>
  Number((await c.query(sql, params)).rows[0].count);
