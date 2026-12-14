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
### Unitários (30)
- Formatação pt-BR: datas DD/MM/AAAA (inclusive fuso), números, kg, ha, GMD, R$, leitura de decimais com vírgula.
- Schemas: fazenda (US-005), animal (US-006), lote (US-009), pesagem (US-011), vacinação (US-014), curral (US-016), trato (US-019).
- Mensagens de exclusão (EXT-04): contagens no singular/plural e gênero do registro.
- CSV e importação (EXT-02): separador, aspas, BOM, proteção contra fórmulas, decimais com vírgula, datas DD/MM/AAAA, cabeçalhos com acento/sinônimos, erros por linha (brinco/RFID repetido, sexo, datas, peso, origem), modelo aceito pela importação; schemas de saída e pesagem em lote.
- Equipamentos: validação de estabilidade e faixa, normalização de RFID, simulador emite leituras instáveis e estabiliza, TCP/IP e Bluetooth retornam "não implementado".

### Banco e RLS (32)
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
- EXT-01: morte em lote muda status, tira do rebanho, entra na mortalidade e na auditoria; causa obrigatória; fazendas diferentes e data futura recusadas; animal vendido não pode ser pesado; idempotência e estorno; saída libera vaga no curral; consulta e outra empresa não registram saídas.
- EXT-02: pesagem em lote tudo ou nada e idempotente; importação cria animais, lote e primeira pesagem, erro em uma linha desfaz tudo e informa a linha; permissão e fazenda validadas.
- EXT-03: agenda lista a previsão pendente, some após nova aplicação e respeita o RLS.
- EXT-04: só proprietário/administrador excluem; animal some com o histórico, fica na auditoria e libera o brinco; pesagem excluída recalcula o último peso; lote com animais e produto em uso bloqueados; lote de confinamento leva tratos; exclusão em lote tudo ou nada; limpar fazenda exige código e proprietário, zera o dashboard e permite excluir a fazenda; outra empresa não alcança.

### Ponta a ponta (9)
- Login inválido bloqueado com mensagem genérica.
- Rota protegida redireciona ao login.
- Operador: vê só a fazenda autorizada, seleciona, cadastra animal, brinco duplicado recusado, fluxo completo do simulador de balança.
- Usuário de consulta não vê ações de cadastro.
- EXT-01/02: seleção na listagem → trocar de lote com animais pré-selecionados → registrar morte → estornar.
- EXT-02: importação de CSV com prévia e exportação da listagem filtrada.
- EXT-01/03: dashboard exibe mortalidade calculada e agenda sanitária.
- EXT-04: proprietário exclui animal pela lista com confirmação; operador não vê o botão.

## Verificação manual realizada
Capturas de tela (desktop 1440 px e celular 390 px) de dashboard, fazendas, animais, ficha do animal, lotes, movimentações, pesagens (manual, simulador, histórico, indicadores), sanidade, confinamento (currais, dietas, lotes, trato, indicadores) e administração, sem erros de console.

## Pendente
- Recuperação de senha com SMTP real (homologação).
- Testes em homologação após deploy (Vercel + Supabase).
- Testes de carga (volumes acima de 10 mil animais).
