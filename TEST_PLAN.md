# Plano de testes

## Níveis
| Nível | Ferramenta | Onde | Comando |
|---|---|---|---|
| Unitário | Vitest | `tests/unit` | `npm run test:unit` |
| Integração de banco / RLS | Vitest + `pg` contra Supabase local (com seed) | `tests/db` | `npm run test:db` |
| Ponta a ponta | Playwright | `tests/e2e` | `CHROME_PATH=/usr/bin/google-chrome npm run test:e2e` |
| Estático | ESLint, TypeScript, `next build` | — | `npm run lint && npm run typecheck && npm run build` |

Os testes de banco simulam o usuário exatamente como o PostgREST (`set local role authenticated` + `request.jwt.claims`) e cada cenário roda em transação revertida (não altera o banco). Os testes e2e criam um animal `E2E-*` e uma pesagem simulada na empresa DEMO; `npm run seed:demo -- --reset` limpa.

## Casos automatizados
### Unitários (17)
- Formatação pt-BR: datas DD/MM/AAAA (inclusive fuso), números, kg, ha, GMD, R$, leitura de decimais com vírgula.
- Schemas: fazenda (US-005), animal (US-006), lote (US-009), pesagem (US-011), vacinação (US-014), curral (US-016), trato (US-019).
- Equipamentos: validação de estabilidade e faixa, normalização de RFID, simulador emite leituras instáveis e estabiliza, TCP/IP e Bluetooth retornam "não implementado".

### Banco e RLS (14)
- Empresa B não enxerga fazendas, animais, pesagens, vacinações, confinamento, auditoria ou usuários da empresa A.
- Empresa B não insere, não altera, não seleciona fazenda nem registra pesagem em dados da empresa A; dashboard retorna zero.
- Dashboard consolidado da empresa A considera exatamente o rebanho e as 3 fazendas da empresa A.
- Anônimo sem acesso a nenhuma tabela.
- Admin da plataforma não lê rebanho de clientes.
- Consulta lê mas não grava; operador restrito à sua fazenda e sem permissão para fazenda/vacinação; gerente não vê fazenda não vinculada.
- Brinco único por fazenda (case-insensitive) e repetível em outra fazenda.
- `tenant_id` não pode ser forjado.
- `row_version` antigo rejeitado (40001); versão correta incrementa, atualiza `sync_updated_at` e grava auditoria com campos alterados.
- Pesagem imutável e sem exclusão física; faixa de peso validada; idempotência por `client_request_id`.
- Capacidade do curral bloqueia entrada excedente sem efeitos parciais.

### Ponta a ponta (4)
- Login inválido bloqueado com mensagem genérica.
- Rota protegida redireciona ao login.
- Operador: vê só a fazenda autorizada, seleciona, cadastra animal, brinco duplicado recusado, fluxo completo do simulador de balança.
- Usuário de consulta não vê ações de cadastro.

## Verificação manual realizada
Capturas de tela (desktop 1440 px e celular 390 px) de dashboard, fazendas, animais, ficha do animal, lotes, movimentações, pesagens (manual, simulador, histórico, indicadores), sanidade, confinamento (currais, dietas, lotes, trato, indicadores) e administração, sem erros de console.

## Pendente
- Recuperação de senha com SMTP real (homologação).
- Testes em homologação após deploy (Vercel + Supabase).
- Testes de carga (volumes acima de 10 mil animais).
