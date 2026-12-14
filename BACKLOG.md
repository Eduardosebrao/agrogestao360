# Backlog do MVP — status

Legenda: ✅ concluída (critérios verificados) · 🟡 parcial (o que falta está descrito) · ⏳ não iniciada nesta entrega.
Verificação: testes automatizados (unit/db/e2e — ver TEST_PLAN.md) e conferência manual com capturas de tela no ambiente local.

| US | Título | Status | Critérios de aceite / observações |
|---|---|---|---|
| US-001 | Login no Sistema | ✅ | E-mail e senha validados pelo Supabase Auth; Access Token JWT + Refresh Token (rotação); `last_access_at` gravado em `register_access`; credenciais inválidas bloqueadas com mensagem genérica; usuário inativo bloqueado. Logout. |
| US-002 | Recuperação de Senha | ✅* | Link enviado por e-mail; expiração configurável (`otp_expiry`, padrão 1 h); hash bcrypt no Auth. *Em produção depende de SMTP configurado (README §3.1). Testado localmente com Mailpit. |
| US-003 | Selecionar Fazenda | ✅ | Lista só fazendas autorizadas (nome e código); contexto ativo gravado em `profiles.active_farm_id`; RLS validado por testes. Troca pelo seletor no topo. |
| US-004 | Dashboard Consolidado | ✅ | Total de animais, área total e plantada, total de fazendas, indicadores consolidados e comparativo por fazenda. |
| US-005 | Cadastrar Fazenda | ✅ | Nome e código obrigatórios; código único por empresa; área > 0; ativar/inativar. |
| US-006 | Cadastrar Animal | ✅ | Brinco obrigatório e único por fazenda; sexo, categoria e fazenda obrigatórios; RFID opcional (único por empresa). |
| US-007 | Consultar Animal | ✅ | Busca por brinco, RFID, nome, lote, categoria, sexo e confinamento; ficha com histórico de pesagens, movimentações, sanidade, confinamento e auditoria. |
| US-008 | Atualizar Dados Animal | ✅ | Auditoria em `audit_logs`; `row_version` incrementado com detecção de conflito; `sync_updated_at` atualizado. |
| US-009 | Criar Lote | ✅ | Código e fazenda obrigatórios; categoria opcional; código único na fazenda. |
| US-010 | Movimentar Animal Entre Lotes | ✅ | Lote origem e destino, data e motivo gravados em histórico imutável; movimentação em grupo. |
| US-011 | Registrar Pesagem Manual | ✅ | Animal e peso obrigatórios; data automática (editável para lançamentos retroativos); histórico preservado (peso imutável, exclusão lógica). |
| US-012 | Importar Pesagem da Balança | 🟡 | **Simulador** completo do fluxo RFID → animal → peso estável → validação → registro (identificado como SIMULAÇÃO). Arquitetura de adaptadores pronta. **TCP/IP e Bluetooth reais não implementados**: dependem de fabricante/modelo/protocolo (docs/INTEGRACOES.md). |
| US-013 | Visualizar Histórico de Pesagens | ✅ | Cronologia, ganho entre pesagens, GMD, médias por lote e gráficos. |
| US-014 | Registrar Vacinação | ✅ | Vacina, animal (ou lote inteiro), responsável e próxima aplicação; alerta de próximas doses no dashboard. |
| US-015 | Registrar Vermifugação | ✅ | Produto, animal e data obrigatórios. |
| US-016 | Cadastrar Curral | ✅ | Código, capacidade e fazenda obrigatórios. |
| US-017 | Criar Lote de Confinamento | ✅ | Curral, data de início e fazenda obrigatórios; um lote ativo por curral. |
| US-018 | Inserir Animal no Confinamento | ✅ | Peso e data de entrada (gera pesagem de entrada); ocupação do curral atualizada e capacidade bloqueada no banco. |
| US-019 | Registrar Trato | ✅ | Dieta, quantidade e data obrigatórias; nº de cabeças registrado no dia. |
| US-020 | Indicadores do Confinamento | ✅ | GMD, dias de cocho, peso médio, consumo médio (docs/INDICADORES.md). |
| US-021 | Dashboard de Rebanho | ✅ | Total de animais, peso médio, GMD médio e **mortalidade** (calculada a partir das saídas por morte — EXT-01, desde 14/12/2026). |
| US-022 | Dashboard de Confinamento | ✅ | Animais confinados, peso médio, lotes ativos, ocupação, dias de cocho, consumo, GMD. |
| US-023 | Operar Sem Internet | ⏳ | Segunda entrega (app mobile). Base pronta: UUIDs (podem ser gerados no dispositivo), `client_request_id`, `row_version`, `sync_updated_at`. |
| US-024 | Sincronizar Dados | ⏳ | Segunda entrega. Base pronta: conflito por `row_version` (SQLSTATE 40001), tabelas `sync_devices`/`sync_operations`, índices de sincronização. |

## Extensões aprovadas em 14/12/2026
Pedidas pelo Eduardo após comparação com um sistema de referência (somente funcionalidades; visual próprio).

| ID | Título | Status | Critérios / observações |
|---|---|---|---|
| EXT-01 | Saídas e mortes | ✅ | Venda, morte, perda, transferência externa, outro; um ou vários animais; causa obrigatória para morte/perda; data não futura; animal sai do rebanho ativo e do confinamento; estorno; auditoria; permissão `exits.write`; libera a mortalidade da US-021. |
| EXT-02 | Ações em lote e planilhas | ✅ | Seleção na listagem → trocar de lote, pesar (pesagem em lote), vacinar, vermifugar, registrar saída. Importação CSV com modelo, prévia e erros por linha (tudo ou nada). Exportação CSV com os filtros da tela. |
| EXT-03 | Agenda sanitária no dashboard | ✅ | Próximas aplicações (30 dias) e atrasadas pendentes, por data/produto/lote, com atalho para registrar a aplicação. |
| EXT-04 | Exclusão de registros lançados por engano | ✅ | Pedido de 14/12/2026. Exclusão lógica com confirmação e auditoria; somente proprietário/administrador (`records.delete`); dependentes excluídos juntos ou exclusão bloqueada com orientação; exclusão de animais em lote; "Limpar dados da fazenda" (proprietário, confirma digitando o código). Usuários continuam com *inativar* (não há exclusão). |
| EXT-05 | Sócios / proprietários de fazendas e animais | ✅ | Pedido de 14/12/2026. Cadastro de sócios (pessoas ou empresas, sem login); participação (%) por fazenda e por animal com soma 100% garantida no banco; animal sem sócios próprios segue os da fazenda; definir sócios de vários animais de uma vez; filtro de animais por sócio; resumo por sócio (fazendas, animais, cabeças equivalentes). Permissão `owners.manage` (proprietário e administrador da fazenda). |

## Definição de Pronto — situação
| Item | Situação |
|---|---|
| Desenvolvimento concluído | ✅ para as histórias marcadas acima |
| Testes unitários | ✅ `tests/unit` |
| Testes de integração | ✅ `tests/db` (RLS, isolamento, regras) e `tests/e2e` |
| Auditoria registrada | ✅ trigger em todas as tabelas de negócio |
| RLS validado | ✅ testes automatizados de isolamento entre empresas e perfis |
| Documentação atualizada | ✅ |
| Revisão de código aprovada | ⏳ aguarda revisão do time |
| Deploy em homologação | ⏳ aguarda criação das contas Supabase/Vercel (README §3) |

## Meta do MVP
Painel web ✅ · Login ✅ · Multi-fazenda ✅ · Fazendas ✅ · Animais ✅ · Lotes ✅ · Pesagens manuais ✅ · Integração com balança 🟡 (simulador) · Vacinação ✅ · Confinamento ✅ · Dashboards ✅ · Segurança com RLS ✅ · Offline/Sincronização/Android/iOS ⏳ (segunda entrega).
