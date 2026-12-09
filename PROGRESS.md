# Progresso — AgroGestão 360

Última atualização: 09/12/2026

## Etapas
| Etapa | Conteúdo | Status |
|---|---|---|
| 1 | Fundação: Next.js, Supabase local, schema base, multi-tenant, RLS, auditoria | ✅ |
| 2 | Autenticação, recuperação de senha, seleção de fazenda, layout | ✅ |
| 3 | Fazendas, animais, lotes, movimentações | ✅ |
| 4 | Pesagens manuais, histórico, indicadores, simulador de balança/RFID | ✅ |
| 5 | Sanidade: vacinação, vermifugação, produtos | ✅ |
| 6 | Confinamento: currais, dietas, lotes, entrada/saída, trato, indicadores | ✅ |
| 7 | Dashboards consolidado, rebanho e confinamento | ✅ |
| 8 | Usuários/perfis/configurações, testes, documentação | ✅ |
| — | Deploy de homologação (Supabase + Vercel) | ⏳ aguarda contas (README §3) |
| — | Segunda entrega: app mobile, offline e sincronização (US-023/024), integração física de balanças | ⏳ |

## Verificações da última entrega
- `npm run lint` e `npm run typecheck`: sem erros.
- `npm run build`: ok.
- `npm run test:unit` 17/17 · `npm run test:db` 14/14 · `npm run test:e2e` 4/4.

## Próximos passos sugeridos
1. Criar projetos Supabase (homologação e produção separados) e Vercel; configurar SMTP.
2. Revisão de código pelo time e testes de aceite com usuários de campo.
3. Definir fabricante/protocolo das balanças e leitores (docs/INTEGRACOES.md).
4. Definir processo de registro de óbitos para liberar o indicador de mortalidade.
5. Iniciar app mobile (Expo) com armazenamento local e sincronização usando `row_version`/`sync_updated_at`.
