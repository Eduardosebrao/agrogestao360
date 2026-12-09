# Changelog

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
