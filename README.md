# AgroGestão 360 — MVP (Painel Web)

Sistema SaaS de gestão pecuária multiempresa e multifazenda: fazendas, rebanho, lotes, pesagens (manual e simulador de balança), sanidade, confinamento e dashboards. Esta entrega cobre o **painel web**. Os aplicativos Android/iOS e a operação offline são a segunda entrega (veja [BACKLOG.md](BACKLOG.md)).

**Stack:** Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS v4, componentes no padrão shadcn/ui (Radix), Recharts, Supabase (Postgres, Auth, RLS), Vercel, GitHub.

| Documento | Conteúdo |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Arquitetura, camadas, segurança, multi-tenant |
| [DATABASE.md](DATABASE.md) | Modelo de dados, constraints, RLS, funções |
| [BACKLOG.md](BACKLOG.md) | Status de cada história vs. critérios de aceite |
| [ASSUMPTIONS.md](ASSUMPTIONS.md) | Premissas e decisões tomadas |
| [TEST_PLAN.md](TEST_PLAN.md) | Estratégia e casos de teste |
| [docs/INDICADORES.md](docs/INDICADORES.md) | Fórmulas dos indicadores |
| [docs/INTEGRACOES.md](docs/INTEGRACOES.md) | Camada de balanças e leitores RFID |
| [PROGRESS.md](PROGRESS.md) / [CHANGELOG.md](CHANGELOG.md) | Andamento e histórico |

---

## 1. Rodar localmente

Pré-requisitos: Node.js 20+ (testado com 22), Docker (para o Supabase local) e npm.

```bash
npm install
npx supabase@latest start          # sobe Postgres, Auth, API e Mailpit locais (aplica as migrations)
cp .env.example .env.local          # preencha com os valores exibidos pelo "supabase start"
npm run seed:demo                   # cria a empresa DEMO (3 fazendas, ~500 animais)
npm run dev                         # http://localhost:3000
```

Valores do `.env.local` no ambiente local (exibidos por `npx supabase status`):

- `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=` chave *anon/publishable*
- `SUPABASE_SERVICE_ROLE_KEY=` chave *service_role/secret* (somente servidor)
- `NEXT_PUBLIC_SITE_URL=http://localhost:3000`
- `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres` (testes de banco)

E-mails de recuperação de senha no ambiente local ficam em **Mailpit**: http://127.0.0.1:54324.

Para recriar os dados de demonstração: `npm run seed:demo -- --reset` (remove **somente** empresas marcadas como DEMO).

### Usuários de demonstração (senha `Demo@2026`)

| E-mail | Perfil | Fazendas |
|---|---|---|
| proprietario@demo.agrogestao360.com.br | Proprietário | todas da empresa |
| admin.fazenda@demo.agrogestao360.com.br | Administrador da fazenda | SH01, BE02 |
| gerente@demo.agrogestao360.com.br | Gerente | SH01, SJ03 |
| veterinario@demo.agrogestao360.com.br | Veterinário | SH01, BE02, SJ03 |
| operador@demo.agrogestao360.com.br | Operador de campo | SH01 |
| consulta@demo.agrogestao360.com.br | Usuário de consulta | SH01, BE02, SJ03 |
| plataforma@demo.agrogestao360.com.br | Administrador da plataforma | (sem acesso ao rebanho) |
| proprietario.b@demo.agrogestao360.com.br | Proprietário de **outra empresa** (DEMO B) | 1 fazenda, 25 animais — usado para demonstrar o isolamento |

Todos os dados de demonstração são fictícios e ficam em empresas com `is_demo = true`; o app exibe uma faixa "Ambiente de demonstração" para esses usuários.

## 2. Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e execução de produção |
| `npm run lint` / `npm run typecheck` | ESLint e TypeScript |
| `npm run test:unit` | Testes unitários (Vitest) |
| `npm run test:db` | Testes de integração do banco e RLS (exige Supabase local + seed) |
| `CHROME_PATH=/usr/bin/google-chrome npm run test:e2e` | Testes ponta a ponta (Playwright; sem `CHROME_PATH` usa o navegador instalado por `npx playwright install chromium`) |
| `npm run db:types` | Regenera os tipos TypeScript do banco |
| `npm run seed:demo [-- --reset]` | Dados de demonstração |

## 3. Publicar (homologação) — passo a passo

### 3.1 Supabase
1. Crie um projeto em https://supabase.com (região São Paulo recomendada). Guarde a senha do banco.
2. Em *Project Settings → API* copie a **Project URL**, a chave **anon/publishable** e a chave **service_role/secret**.
3. Aplique as migrations a partir do seu computador:
   ```bash
   npx supabase@latest login
   npx supabase@latest link --project-ref <ref-do-projeto>
   npx supabase@latest db push
   ```
4. *Authentication → Sign In / Providers*: desative "Allow new users to sign up" (usuários são criados pelo administrador no app). Senha mínima 8 caracteres.
5. *Authentication → URL Configuration*: **Site URL** = URL da Vercel (ex.: `https://agrogestao360.vercel.app`) e em **Redirect URLs** adicione `https://<seu-dominio>/**`.
6. *Authentication → Emails → SMTP Settings*: configure um SMTP próprio (Resend, SendGrid, Amazon SES etc.). O SMTP padrão do Supabase tem limite baixo de envios e serve só para testes. Opcional: ajuste o tempo de expiração do link (*Email OTP Expiration*, padrão 3600 s).
7. (Opcional, só homologação) Dados de demonstração: no seu computador, com `.env.local` apontando para o projeto remoto, rode `npm run seed:demo`. **Não rode o seed no projeto de produção.** Recomenda-se um projeto Supabase separado para produção.

### 3.2 Vercel
1. Em https://vercel.com, *Add New → Project* e importe o repositório `agrogestao360` do GitHub (framework detectado: Next.js).
2. Variáveis de ambiente (*Settings → Environment Variables*):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (**sem** prefixo `NEXT_PUBLIC_`; usada apenas no servidor)
   - `NEXT_PUBLIC_SITE_URL` = URL pública do app
3. *Deploy*. Depois confira a Site URL do passo 3.1.5.

## 4. Backup e recuperação
- Plano Pro do Supabase: backups diários automáticos (7 dias); Point-in-Time Recovery opcional.
- Complementar: `npx supabase@latest db dump --data-only -f backup.sql` agendado (ex.: GitHub Actions semanal) com armazenamento externo criptografado.
- O schema está versionado em `supabase/migrations` — um ambiente novo é recriado com `db push`.
- Exclusões são lógicas (`deleted_at`) e toda alteração fica em `audit_logs`, o que permite reconstruir registros.

## 5. Segurança — resumo
- Senhas ficam **apenas** no Supabase Auth (bcrypt). Nenhuma tabela da aplicação armazena senhas.
- JWT de acesso (1 h) + refresh token com rotação, em cookies httpOnly gerenciados por `@supabase/ssr`.
- RLS ativo e forçado em todas as tabelas; o papel `anon` não tem acesso a nenhuma tabela.
- A chave `service_role` é usada somente em código de servidor (`server-only`) para criar usuários e no seed.
- Testes automatizados garantem que uma empresa não lê nem grava dados de outra (`tests/db/rls.test.ts`).
