# Arquitetura — AgroGestão 360 (MVP Web)

## Visão geral
```
Navegador ──HTTPS──> Vercel (Next.js 16: React Server Components + Server Actions + proxy.ts)
                          │  @supabase/ssr (cookies httpOnly, JWT do usuário)
                          ▼
                    Supabase: Auth (GoTrue) · PostgREST · Postgres (RLS, triggers, RPCs)
```
- **Sem API própria intermediária**: o servidor Next.js chama o Supabase com o JWT do usuário; o Postgres aplica RLS em toda consulta. A chave `service_role` só é usada em `src/lib/supabase/admin.ts` (criação de usuários) e no script de seed.
- **Regras de negócio críticas no banco**: unicidade, capacidade de curral, imutabilidade de pesagens, concorrência otimista (`row_version`), auditoria e idempotência são garantidas por constraints/triggers/RPCs. Assim o futuro app mobile e a sincronização offline herdam as mesmas regras.
- **Front-end**: páginas são Server Components que consultam views/RPCs; formulários são Client Components com `useActionState` chamando Server Actions que validam com **zod** e traduzem erros do banco para mensagens em pt-BR (`friendlyDbError`).

## Pastas
```
src/
  proxy.ts                  sessão, proteção de rotas, headers de segurança
  app/(auth)/               login, recuperar/redefinir senha (+ auth/callback)
  app/(app)/                área autenticada: dashboard, fazendas, pecuaria, pesagens,
                            sanidade, confinamento, administracao, conta, selecionar-fazenda
  components/ui/            componentes base (padrão shadcn/ui)
  components/app/           formulário, tabelas, filtros, paginação, seletor de animais
  components/layout/        shell (menu lateral recolhível), seletor de fazenda, menu do usuário
  components/charts/        gráficos Recharts
  lib/auth/                 sessão, permissões (espelho da matriz do banco)
  lib/supabase/             clientes server/browser/admin e tipos gerados
  lib/validation/           schemas zod
  lib/equipment/            interfaces de balança/RFID, simuladores, registro de adaptadores
  lib/format.ts             formatação pt-BR
supabase/migrations/        schema versionado
scripts/seed-demo.ts        dados fictícios de demonstração
tests/unit · tests/db · tests/e2e
```

## Multi-tenant e contexto de fazenda
- Hierarquia: **empresa (tenant)** → **fazendas** → **usuários** vinculados por fazenda com um perfil (`user_farms.role_code`).
- Proprietário (`profiles.tenant_role = 'owner'`) acessa todas as fazendas da empresa. Demais perfis só as fazendas vinculadas.
- `tenant_id` é sempre derivado da fazenda por trigger (não pode ser forjado pelo cliente).
- **Fazenda ativa** (US-003): gravada em `profiles.active_farm_id` via RPC `set_active_farm` (valida acesso). "Todas (consolidado)" = `null`. As telas filtram pelo escopo `scopeFarmIds`; o RLS garante o limite real.

## Autenticação (US-001/002)
- Supabase Auth: e-mail/senha com hash bcrypt, Access Token JWT (1 h) e Refresh Token com rotação, armazenados em cookies httpOnly.
- `register_access()` grava `last_access_at` e bloqueia usuário inativo/sem empresa. Usuário inativado também é banido no Auth.
- Recuperação: `resetPasswordForEmail` → link com expiração configurável (padrão 1 h) → `/auth/callback` → `/redefinir-senha`. Mensagens não revelam se o e-mail existe.
- Cadastro público desabilitado; usuários são criados por quem tem `users.manage`.

## Autorização
- Perfis: Admin plataforma, Proprietário, Admin fazenda, Gerente, Veterinário, Operador de campo, Consulta. Matriz em `role_permissions` (tela *Administração → Perfis e permissões*).
- Banco: `has_permission(perm, farm_id)` usado nas políticas de INSERT/UPDATE e nas RPCs. Front: `can(session, perm)` só esconde ações.

## Concorrência, auditoria e preparação offline
- `row_version` incrementa a cada UPDATE; se o cliente envia versão diferente da atual, o trigger rejeita (SQLSTATE 40001) — base para resolução de conflitos da sincronização (US-024).
- `sync_updated_at` em todas as tabelas para sincronização incremental; `client_request_id` (único) em pesagens/sanidade/trato para idempotência; tabelas `sync_devices` e `sync_operations` reservadas para o app mobile.
- `audit_logs` registra INSERT/UPDATE/DELETE com campos alterados, valores antes/depois, usuário e data.

## Equipamentos
Veja [docs/INTEGRACOES.md](docs/INTEGRACOES.md). Interfaces `ScaleAdapter`/`RfidReaderAdapter`; no MVP só o simulador (claramente identificado) é operacional.

## Segurança
- RLS habilitado e **forçado** em todas as tabelas; `anon` sem grants.
- Headers: `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`; `poweredByHeader` desligado.
- Busca textual saneada antes de ir para filtros PostgREST.
- Segredos apenas em variáveis de ambiente do servidor; `.env*` ignorado pelo git.
