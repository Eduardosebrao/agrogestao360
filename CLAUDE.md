# CLAUDE.md — guia para agentes neste repositório

@AGENTS.md

Idioma: todo texto de interface, mensagens de erro e documentação em **português (pt-BR)**. Datas DD/MM/AAAA, decimais com vírgula, kg, ha, R$.

## Regras do projeto
- Escopo: somente o backlog do MVP (BACKLOG.md). Não adicionar módulos (financeiro, agricultura, reprodução...).
- Nada de dados fixos em componentes: tudo vem do Supabase.
- Toda tabela de negócio tem `tenant_id`, `farm_id` (quando aplicável), `created_at/by`, `updated_at/by`, `row_version`, `sync_updated_at`, `deleted_at`. Use `select public.apply_standard_triggers('public.tabela', <tem_farm>, <auditar>)` ao criar tabelas novas e escreva políticas RLS.
- Nunca use `delete` físico em dados de negócio: use `deleted_at`.
- Alterações de schema só por nova migration em `supabase/migrations/` (nunca edite migrations já aplicadas em produção). Depois: `npm run db:types`.
- Regras críticas (permissão, capacidade, idempotência) ficam no banco (constraints, triggers, RPCs) — o front apenas reflete.
- `SUPABASE_SERVICE_ROLE_KEY` só em `src/lib/supabase/admin.ts` (server-only). Nunca prefixe segredos com `NEXT_PUBLIC_`.
- Atualize PROGRESS.md, CHANGELOG.md e BACKLOG.md a cada entrega; registre premissas em ASSUMPTIONS.md.

## Next.js 16 neste projeto
- `src/proxy.ts` substitui o antigo middleware (refresh de sessão, redirecionamento, headers).
- Tipos `PageProps<"/rota">` gerados por `npx next typegen`.
- Server Actions retornam `ActionState` (`src/lib/actions.ts`); formulários usam `FormShell` (`src/components/app/form.tsx`).

## Verificação antes de concluir
`npm run lint && npm run typecheck && npm run test:unit && npm run test:db && npm run build` (e e2e quando mexer em fluxos).
