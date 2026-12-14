# Changelog

## [0.4.0] — 2026-12-16 — Sócios e proprietários (EXT-05)
Pedido do Eduardo em 14/12/2026: fazendas e animais podem ter mais de um dono, com percentual.
### Adicionado
- **Cadastro de sócios** (*Fazendas › Sócios e proprietários*): nome, CPF/CNPJ, contato, ativo/inativo. Mostra por sócio as fazendas e percentuais, os animais ativos em que tem participação e as cabeças equivalentes.
- **Sócios da fazenda:** na página da fazenda, informe cada sócio e o percentual (ex.: 70% / 30%). A soma tem que dar 100%.
- **Sócios do animal:** por padrão o animal pertence aos sócios da fazenda. Na ficha do animal ou selecionando vários na lista (*Definir sócios*), é possível dar sócios próprios (ex.: 50% de uma pessoa e 50% de outra) ou voltar a seguir a fazenda.
- Filtro **Sócio** na lista de animais.
- Regras no banco: soma 100% verificada ao gravar, permissão nova `owners.manage` (proprietário e administrador da fazenda), RLS e auditoria.
### Alterado
- O campo "Responsável / proprietário" da fazenda virou um sócio com 100% (migração automática) e saiu do formulário.
- Seed de demonstração: limpeza (`--reset`) passa a remover também as saídas de animais.

## [0.3.0] — 2026-12-15 — Exclusão de registros (EXT-04)
Pedido do Eduardo em 14/12/2026: "não existe a possibilidade de deletar dados".
### Adicionado
- **Excluir registros lançados por engano:** botão *Excluir* (com confirmação) em animais (lista, ficha e ações em lote), lotes, movimentações, vacinações, vermifugações, currais, lotes de confinamento, tratos, dietas, produtos sanitários e fazendas. Pesagens continuam com a exclusão que já existia.
- A exclusão é **lógica** (`deleted_at`): o registro some das telas e dos indicadores, mas fica no banco e na auditoria (`SOFT_DELETE`). Brinco, código e RFID ficam livres para novo cadastro.
- Regras no banco (`delete_record`, `delete_records`): animal leva junto o próprio histórico; lote de confinamento leva junto entradas e tratos; lote com animais ativos, curral com lotes, dieta/produto já usados e fazenda com dados são bloqueados com mensagem explicando o que fazer.
- **Limpar dados da fazenda** (somente proprietário, exige digitar o código da fazenda): apaga animais, lotes, pesagens, sanidade e confinamento de uma fazenda — útil para remover dados de teste/demonstração (`clear_farm_data`).
- Permissão nova `records.delete` (proprietário e administrador da fazenda).

## [0.2.1] — 2026-12-14 — Publicação de testes
### Adicionado
- Rota `/api/saude` (pública, sem segredos) que mostra se as variáveis do Supabase estão configuradas e se a API de autenticação aceita a chave pública. Ajuda a diagnosticar implantações na Vercel.
### Alterado
- Login: falhas de configuração ou de rede deixam de aparecer como "E-mail ou senha inválidos" e passam a ter mensagem própria (registrada no log do servidor).

## [0.2.0] — 2026-12-14 — Extensões aprovadas (EXT-01..03)
Itens aprovados pelo Eduardo em 14/12/2026 após comparação com um sistema de referência (só funcionalidades; o visual continua próprio).
### Adicionado
- **Saídas e mortes (EXT-01):** registro de venda, morte, perda, transferência externa e outros, para um ou vários animais em uma transação (`register_exits`); causa obrigatória para morte/perda; peso de saída opcional; o animal sai do rebanho ativo e do confinamento (libera a vaga do curral); estorno (`cancel_exit`); tela *Pecuária › Saídas e mortes* com filtros e totais; permissão nova `exits.write`.
- **Mortalidade no dashboard (US-021):** passa a ser calculada (mortes no período ÷ rebanho exposto). Fórmula em docs/INDICADORES.md.
- **Ações em lote (EXT-02):** seleção de animais na listagem com barra de ações (trocar de lote, pesar, vacinar, vermifugar, registrar saída); os formulários abrem com os animais pré-selecionados. **Pesagem em lote** (*Pesagens › Pesagem em lote*, `register_weighings`, tudo ou nada e idempotente).
- **Importação e exportação por planilha (EXT-02):** importação de animais por CSV com modelo para download, prévia e validação por linha no navegador e no banco (`import_animals`, tudo ou nada, até 2.000 linhas, peso vira a primeira pesagem); exportação da listagem (mesmos filtros) em CSV para Excel.
- **Agenda sanitária (EXT-03):** card no dashboard com as próximas aplicações (30 dias) e as atrasadas ainda não feitas, agrupadas por data, produto e lote, com atalho para registrar a aplicação já com os animais pendentes selecionados (`health_agenda`).
- Filtro de situação na listagem de animais (ativos, vendidos, mortos...) e aviso de saída na ficha do animal.

## [0.1.0] — 2026-12-09 — MVP Web
### Adicionado
- Fundação multiempresa/multifazenda com Supabase (Postgres, Auth, RLS forçado), auditoria, controle de versão (`row_version`) e campos de sincronização.
- Autenticação: login, logout, recuperação e redefinição de senha, último acesso, bloqueio de inativos.
- Seleção de fazenda ativa e dashboard consolidado com filtros (fazenda, período, lote, categoria).
- Fazendas (CRUD, ativar/inativar), animais (cadastro, consulta, ficha com histórico e auditoria), lotes e movimentações.
- Pesagens manuais, histórico, indicadores (GMD, médias por lote, distribuição) e simulador de balança/RFID.
- Sanidade: vacinação, vermifugação, cadastro de produtos e alertas de próximas doses.
- Confinamento: currais, dietas, lotes de confinamento, entrada/saída de animais com controle de capacidade, trato diário e indicadores.
- Dashboards de rebanho e confinamento.
- Administração: usuários (criação, vínculos por fazenda, inativação, link de redefinição), perfis e permissões, configurações e equipamentos; página "Minha conta".
- Dados de demonstração (empresa DEMO com 3 fazendas e ~500 animais + empresa DEMO B para isolamento).
- Testes unitários, de banco/RLS e e2e; documentação.
