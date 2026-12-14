# Banco de dados — AgroGestão 360

Postgres (Supabase). Schema em `supabase/migrations/`:

| Migration | Conteúdo |
|---|---|
| `…0100_fundacao.sql` | extensões, perfis/permissões, empresas, profiles, fazendas, vínculos, configurações, auditoria, sincronização, funções auxiliares de acesso, triggers padrão |
| `…0200_pecuaria.sql` | categorias, lotes, animais, movimentações, equipamentos, pesagens |
| `…0300_sanidade_confinamento.sql` | produtos sanitários, vacinações, vermifugações, currais, dietas, lotes de confinamento, animais no confinamento, trato |
| `…0400_rls.sql` | matriz de permissões, categorias padrão, RLS e grants |
| `…0500_funcoes_indicadores.sql` | RPCs de negócio, views de consulta e `dashboard_summary` |
| `…0600_indicadores_lote.sql` | indicadores de pesagem por lote e distribuição de peso |
| `…0700_indices_sincronizacao.sql` | índices `(tenant_id, sync_updated_at)` para sincronização incremental |
| `20261214000100_saidas_mortes.sql` | EXT-01..03: saídas, pesagem em lote, importação, agenda sanitária |
| `20261215000100_exclusao_registros.sql` | EXT-04: permissão `records.delete`, `delete_record`, `delete_records`, `clear_farm_data` |
| `20261216000100_socios.sql` | EXT-05: `owners`, `farm_owners`, `animal_owners`, `set_farm_owners`, `set_animal_owners`, `owner_summary`, `v_animal_owners`, `v_animals.owner_ids`, permissão `owners.manage` |

## Colunas de controle (todas as tabelas de negócio)
`id uuid` (gen_random_uuid) · `tenant_id` · `farm_id` (quando aplicável) · `created_at`, `created_by` · `updated_at`, `updated_by` · `row_version` · `sync_updated_at` · `deleted_at` (exclusão lógica).
Mantidas pelos triggers `tg_set_row_metadata` (metadados + controle de versão), `tg_set_tenant_from_farm` e `tg_audit`, aplicados por `apply_standard_triggers(tabela, com_fazenda, auditar)`.

## Tabelas
| Tabela | Finalidade | Regras principais |
|---|---|---|
| `tenants` | empresas | `is_demo` separa dados de demonstração |
| `profiles` | dados do usuário (1:1 com `auth.users`, **sem senha**) | `tenant_role` (owner), `active`, `active_farm_id`, `last_access_at`, `is_platform_admin` |
| `roles`, `permissions`, `role_permissions` | matriz de perfis | — |
| `user_farms` | vínculo usuário × fazenda × perfil | único (user, farm); mesma empresa |
| `tenant_settings` | parâmetros (peso mín./máx., alerta de dose, meta GMD) | criado por trigger |
| `farms` | fazendas | código único por empresa (case-insensitive); área total > 0; área plantada ≤ total; ativa/inativa |
| `animal_categories` | categorias (sistema + empresa) | sexo compatível |
| `lots` | lotes de manejo | código único por fazenda |
| `animals` | rebanho; `id` é o identificador interno permanente | brinco único por fazenda; RFID único por empresa; sexo e categoria obrigatórios e compatíveis; status; último peso desnormalizado |
| `animal_movements` | histórico de movimentação (origem, destino, data, lote em batch) | imutável |
| `equipment` | balanças e leitores | conexão tcp_ip/bluetooth/serial/simulador; simulador marcado |
| `weighings` | pesagens | peso > 0; origem (manual, simulador, balança, entrada confinamento); animal/peso/data imutáveis; `client_request_id` único |
| `health_products` | vacinas e vermífugos | tipo validado no uso |
| `vaccinations` | vacinação | responsável obrigatório; próxima dose > aplicação |
| `dewormings` | vermifugação | produto, animal e data obrigatórios |
| `pens` | currais | código único por fazenda; capacidade > 0 |
| `diets` | dietas | MS %, custo/kg |
| `feedlot_lots` | lotes de confinamento | curral e data de início obrigatórios; um lote ativo por curral |
| `feedlot_animals` | animais no confinamento | peso e data de entrada; um confinamento ativo por animal; capacidade do curral validada com lock |
| `feedings` | trato diário | dieta, quantidade (> 0) e data obrigatórias; data dentro do período do lote; nº de cabeças registrado |
| `animal_exits` | saídas do rebanho (venda, morte, perda, transferência, outro) | uma saída vigente por animal; causa obrigatória para morte/perda; data não futura; guarda o lote na saída; estorno = `deleted_at`; `client_request_id` |
| `owners` | sócios/proprietários (pessoas ou empresas, sem login) | nome único na empresa; não exclui se tiver participação |
| `farm_owners` | participação (%) do sócio na fazenda | soma 100% por fazenda (trigger adiado); um registro vigente por sócio |
| `animal_owners` | participação (%) própria do animal | soma 100% por animal; sem linhas = segue a fazenda (`v_animal_owners`) |
| `audit_logs` | auditoria | somente leitura via RLS (`audit.view`) |
| `sync_devices`, `sync_operations` | preparação para sincronização mobile | `client_request_id` único por empresa |

Integridade entre fazendas: FKs compostas `(registro_id, farm_id)` impedem, por exemplo, colocar um animal num lote de outra fazenda.

## Funções (RPC)
| Função | Uso |
|---|---|
| `register_access()` | registra último acesso no login; recusa usuário inativo |
| `set_active_farm(farm)` | grava a fazenda ativa (valida acesso) |
| `move_animals(ids[], lote_destino, data, motivo)` | US-010, transacional |
| `register_weighing(animal, peso, data, origem, equipamento, rfid, client_request_id, obs)` | US-011/012, valida faixa de peso, idempotente |
| `feedlot_add_animals(lote, data, ids[], pesos[])` | US-018, valida capacidade e registra pesagem de entrada |
| `feedlot_remove_animal`, `feedlot_close_lot` | saída e encerramento |
| `dashboard_summary(fazenda, início, fim, lote, categoria)` | US-004/021/022 |
| `weighing_lot_indicators(...)`, `weight_distribution(...)` | US-013 indicadores |
| `register_exits(ids[], tipo, data, causa, destino, obs, pesos[], client_request_id)` | EXT-01, transacional e idempotente; encerra confinamento e muda o status do animal |
| `cancel_exit(saida)` | EXT-01, estorno (reativa o animal) |
| `register_weighings(ids[], pesos[], data, client_request_id, obs)` | EXT-02, pesagem em lote (tudo ou nada), reaproveita `register_weighing` |
| `import_animals(fazenda, linhas jsonb)` | EXT-02, importação de planilha (tudo ou nada; erro indica a linha) |
| `health_agenda(fazenda, dias, dias_atraso)` | EXT-03, agenda sanitária (security invoker) |
| `delete_record(tipo, id)` | EXT-04, exclusão lógica de um registro (animal, lot, weighing, vaccination, deworming, movement, pen, feedlot_lot, feeding, diet, health_product, farm) com dependentes; devolve contagens |
| `delete_records(tipo, ids[])` | EXT-04, exclusão de vários registros do mesmo tipo (tudo ou nada) |
| `set_farm_owners(fazenda, participações)` | EXT-05, substitui os sócios da fazenda (jsonb `[{owner_id, share_pct}]`, soma 100% ou vazio) |
| `set_animal_owners(animais[], participações)` | EXT-05, sócios próprios de um ou vários animais; lista vazia = seguir a fazenda |
| `owner_summary(fazendas[])` | EXT-05, por sócio: fazendas e %, animais ativos com participação e cabeças equivalentes |
| `clear_farm_data(fazenda, código)` | EXT-04, limpa os dados de uma fazenda; só proprietário; exige o código da fazenda |

Views (`security_invoker`, respeitam RLS): `v_animals`, `v_animal_performance`, `v_lot_summary`, `v_pen_occupancy`, `v_feedlot_lot_indicators`, `v_health_history`, `v_animal_exits`.

## RLS
- Funções `SECURITY DEFINER` estáveis: `current_profile_tenant()`, `accessible_farm_ids()`, `has_farm_access(farm)`, `farm_role(farm)`, `has_permission(perm, farm)`, `has_tenant_permission(perm)`.
- Tabelas por fazenda: SELECT = `has_farm_access(farm_id)`; INSERT/UPDATE = `has_permission(<permissão do módulo>, farm_id)`. Sem política de DELETE (exclusão lógica), exceto vínculos `user_farms`.
- Tabelas por empresa (produtos, dietas, categorias da empresa): SELECT = mesma empresa; escrita com permissão de empresa.
- Escrita exige fazenda ativa (fazenda inativada fica somente leitura).
- Admin da plataforma não lê dados operacionais dos clientes.

## Índices
Índices em todas as FKs, `farm_id`, `(farm_id, upper(ear_tag))`, RFID, `weighings (animal_id, weighed_at)`, `(tenant_id, sync_updated_at)`, além de trigram (`pg_trgm`) para busca por brinco/nome.

## Tipos TypeScript
`npm run db:types` gera `src/lib/supabase/database.types.ts`.
