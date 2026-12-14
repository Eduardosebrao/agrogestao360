-- =============================================================================
-- AgroGestão 360 — Migration 20261215-0100: Exclusão de registros lançados por
-- engano (EXT-04) e limpeza dos dados de uma fazenda (ex.: dados de demonstração).
--
-- Estratégia (ver ASSUMPTIONS.md):
--   * A exclusão é sempre LÓGICA (deleted_at): o registro some das telas e dos
--     indicadores, mas continua no banco e na auditoria (ação SOFT_DELETE).
--   * Somente proprietário e administrador da fazenda (permissão records.delete).
--     Pesagens continuam usando a permissão weighings.delete já existente.
--   * Registros "filhos" sem sentido sozinhos são excluídos junto (ex.: pesagens
--     de um animal cadastrado por engano). Quando a exclusão deixaria dados
--     órfãos com uso real (lote com animais, curral com lotes, produto em uso),
--     ela é bloqueada com uma mensagem explicando o que fazer.
--   * Saída/morte NÃO é exclusão: animal vendido ou morto continua no histórico.
-- =============================================================================

insert into public.permissions (code, module, description) values
  ('records.delete', 'Administração', 'Excluir registros lançados por engano (exclusão lógica, mantida na auditoria)');

insert into public.role_permissions (role_code, permission_code)
select r, 'records.delete' from unnest(array['owner', 'farm_admin']) r;

-- -----------------------------------------------------------------------------
-- Helper interno: exclusão lógica de linhas ainda vigentes de uma tabela
-- -----------------------------------------------------------------------------
create or replace function public.soft_delete_where(p_table text, p_where text, p_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  execute format('update public.%I set deleted_at = now() where deleted_at is null and %s', p_table, p_where)
    using p_id;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.soft_delete_where(text, text, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RPC: excluir um registro (e seus dependentes diretos)
-- p_entity: animal | lot | weighing | vaccination | deworming | movement | pen |
--           feedlot_lot | feeding | diet | health_product | farm
-- Retorna jsonb com a quantidade de registros excluídos por tipo.
-- -----------------------------------------------------------------------------
create or replace function public.delete_record(p_entity text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_table text; v_farm uuid; v_tenant uuid; v_n int; v_result jsonb := '{}'::jsonb; v_code text;
begin
  v_table := case p_entity
    when 'animal' then 'animals' when 'lot' then 'lots' when 'weighing' then 'weighings'
    when 'vaccination' then 'vaccinations' when 'deworming' then 'dewormings' when 'movement' then 'animal_movements'
    when 'pen' then 'pens' when 'feedlot_lot' then 'feedlot_lots' when 'feeding' then 'feedings'
    when 'diet' then 'diets' when 'health_product' then 'health_products' when 'farm' then 'farms'
    else null end;
  if v_table is null then
    raise exception 'Tipo de registro inválido para exclusão.' using errcode = '22023';
  end if;

  -- Localiza o registro vigente e a fazenda/empresa dona dele
  if p_entity = 'farm' then
    select id, tenant_id, code into v_farm, v_tenant, v_code from public.farms where id = p_id and deleted_at is null for update;
    if v_farm is null or v_tenant is distinct from public.current_profile_tenant() then
      raise exception 'Registro não encontrado ou já excluído.' using errcode = '22023';
    end if;
  elsif p_entity in ('diet', 'health_product') then
    execute format('select tenant_id from public.%I where id = $1 and deleted_at is null for update', v_table) into v_tenant using p_id;
    if v_tenant is null or v_tenant is distinct from public.current_profile_tenant() then
      raise exception 'Registro não encontrado ou já excluído.' using errcode = '22023';
    end if;
  else
    execute format('select farm_id from public.%I where id = $1 and deleted_at is null for update', v_table) into v_farm using p_id;
    if v_farm is null or not public.has_farm_access(v_farm) then
      raise exception 'Registro não encontrado ou já excluído.' using errcode = '22023';
    end if;
  end if;

  -- Permissão
  if p_entity = 'farm' then
    if not public.is_tenant_owner() then
      raise exception 'Somente o proprietário pode excluir fazendas.' using errcode = '42501';
    end if;
  elsif p_entity in ('diet', 'health_product') then
    if not public.has_tenant_permission('records.delete') then
      raise exception 'Somente o proprietário ou o administrador da fazenda pode excluir registros.' using errcode = '42501';
    end if;
  elsif p_entity = 'weighing' then
    if not public.has_permission('weighings.delete', v_farm) then
      raise exception 'Sem permissão para excluir pesagens.' using errcode = '42501';
    end if;
  elsif not public.has_permission('records.delete', v_farm) then
    raise exception 'Somente o proprietário ou o administrador da fazenda pode excluir registros.' using errcode = '42501';
  end if;

  -- Regras por tipo
  case p_entity
  when 'animal' then
    -- animal cadastrado por engano: some junto com todo o histórico dele
    v_result := jsonb_build_object(
      'pesagens',       public.soft_delete_where('weighings', 'animal_id = $1', p_id),
      'vacinacoes',     public.soft_delete_where('vaccinations', 'animal_id = $1', p_id),
      'vermifugacoes',  public.soft_delete_where('dewormings', 'animal_id = $1', p_id),
      'movimentacoes',  public.soft_delete_where('animal_movements', 'animal_id = $1', p_id),
      'confinamentos',  public.soft_delete_where('feedlot_animals', 'animal_id = $1', p_id),
      'saidas',         public.soft_delete_where('animal_exits', 'animal_id = $1', p_id));
  when 'lot' then
    select count(*) into v_n from public.animals where lot_id = p_id and status = 'ativo' and deleted_at is null;
    if v_n > 0 then
      raise exception 'O lote ainda tem % animal(is) ativo(s). Mova-os para outro lote antes de excluir.', v_n using errcode = '22023';
    end if;
  when 'pen' then
    select count(*) into v_n from public.feedlot_lots where pen_id = p_id and deleted_at is null;
    if v_n > 0 then
      raise exception 'O curral possui % lote(s) de confinamento. Exclua esses lotes antes ou apenas inative o curral.', v_n using errcode = '22023';
    end if;
  when 'feedlot_lot' then
    v_result := jsonb_build_object(
      'animais_no_lote', public.soft_delete_where('feedlot_animals', 'feedlot_lot_id = $1', p_id),
      'tratos',          public.soft_delete_where('feedings', 'feedlot_lot_id = $1', p_id));
  when 'diet' then
    if exists (select 1 from public.feedlot_lots where diet_id = p_id and deleted_at is null)
       or exists (select 1 from public.feedings where diet_id = p_id and deleted_at is null) then
      raise exception 'A dieta já foi usada em lotes ou tratos. Para deixar de usá-la, desmarque "Dieta ativa".' using errcode = '22023';
    end if;
  when 'health_product' then
    if exists (select 1 from public.vaccinations where product_id = p_id and deleted_at is null)
       or exists (select 1 from public.dewormings where product_id = p_id and deleted_at is null) then
      raise exception 'O produto já foi usado em aplicações. Para deixar de usá-lo, desmarque "Ativo".' using errcode = '22023';
    end if;
  when 'farm' then
    if exists (select 1 from public.animals where farm_id = p_id and deleted_at is null)
       or exists (select 1 from public.lots where farm_id = p_id and deleted_at is null)
       or exists (select 1 from public.pens where farm_id = p_id and deleted_at is null) then
      raise exception 'A fazenda ainda tem animais, lotes ou currais. Use "Limpar dados da fazenda" antes de excluí-la, ou apenas inative-a.' using errcode = '22023';
    end if;
    v_result := jsonb_build_object(
      'equipamentos', public.soft_delete_where('equipment', 'farm_id = $1', p_id),
      'vinculos',     public.soft_delete_where('user_farms', 'farm_id = $1', p_id));
    update public.profiles set active_farm_id = null where active_farm_id = p_id;
  else
    null; -- pesagem, vacinação, vermifugação, movimentação, trato: exclusão simples
  end case;

  perform public.soft_delete_where(v_table, 'id = $1', p_id);
  return v_result || jsonb_build_object('registro', 1);
end $$;

-- -----------------------------------------------------------------------------
-- RPC: excluir vários registros do mesmo tipo (tudo ou nada). Soma as contagens.
-- -----------------------------------------------------------------------------
create or replace function public.delete_records(p_entity text, p_ids uuid[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_r jsonb; v_sum jsonb := '{}'::jsonb; k text; v numeric;
begin
  if coalesce(array_length(p_ids, 1), 0) = 0 then
    raise exception 'Selecione ao menos um registro.' using errcode = '22023';
  end if;
  if array_length(p_ids, 1) > 1000 then
    raise exception 'Exclua no máximo 1.000 registros por vez.' using errcode = '22023';
  end if;
  if p_entity = 'farm' then
    raise exception 'Exclua fazendas uma de cada vez.' using errcode = '22023';
  end if;
  foreach v_id in array p_ids loop
    v_r := public.delete_record(p_entity, v_id);
    for k, v in select key, value::numeric from jsonb_each_text(v_r) loop
      v_sum := v_sum || jsonb_build_object(k, coalesce((v_sum ->> k)::numeric, 0) + v);
    end loop;
  end loop;
  return v_sum;
end $$;

-- -----------------------------------------------------------------------------
-- RPC: limpar todos os dados de uma fazenda (somente proprietário).
-- Exige digitar o código da fazenda como confirmação. Mantém a fazenda, os
-- usuários, os equipamentos e os cadastros da empresa (produtos, dietas).
-- -----------------------------------------------------------------------------
create or replace function public.clear_farm_data(p_farm_id uuid, p_confirm_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_farm record; v_result jsonb;
begin
  select id, tenant_id, code into v_farm from public.farms where id = p_farm_id and deleted_at is null for update;
  if v_farm.id is null or v_farm.tenant_id is distinct from public.current_profile_tenant() then
    raise exception 'Fazenda não encontrada.' using errcode = '22023';
  end if;
  if not public.is_tenant_owner() then
    raise exception 'Somente o proprietário pode limpar os dados de uma fazenda.' using errcode = '42501';
  end if;
  if upper(trim(coalesce(p_confirm_code, ''))) <> upper(v_farm.code) then
    raise exception 'Código de confirmação incorreto. Digite exatamente o código da fazenda (%).', v_farm.code using errcode = '22023';
  end if;

  -- Último peso do animal é desnormalizado: como os animais também serão
  -- excluídos, não há necessidade de recalcular a cada pesagem.
  perform set_config('app.skip_last_weight', 'on', true);
  v_result := jsonb_build_object(
    'tratos',          public.soft_delete_where('feedings', 'farm_id = $1', p_farm_id),
    'confinamentos',   public.soft_delete_where('feedlot_animals', 'farm_id = $1', p_farm_id),
    'lotes_confinamento', public.soft_delete_where('feedlot_lots', 'farm_id = $1', p_farm_id),
    'currais',         public.soft_delete_where('pens', 'farm_id = $1', p_farm_id),
    'saidas',          public.soft_delete_where('animal_exits', 'farm_id = $1', p_farm_id),
    'vacinacoes',      public.soft_delete_where('vaccinations', 'farm_id = $1', p_farm_id),
    'vermifugacoes',   public.soft_delete_where('dewormings', 'farm_id = $1', p_farm_id),
    'pesagens',        public.soft_delete_where('weighings', 'farm_id = $1', p_farm_id),
    'movimentacoes',   public.soft_delete_where('animal_movements', 'farm_id = $1', p_farm_id),
    'animais',         public.soft_delete_where('animals', 'farm_id = $1', p_farm_id),
    'lotes',           public.soft_delete_where('lots', 'farm_id = $1', p_farm_id));
  perform set_config('app.skip_last_weight', 'off', true);
  return v_result;
end $$;

-- Pula o recálculo do último peso durante a limpeza em massa
create or replace function public.tg_weighings_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_setting('app.skip_last_weight', true) = 'on' then return null; end if;
  perform public.refresh_animal_last_weight(coalesce(new.animal_id, old.animal_id));
  return null;
end $$;

revoke execute on function public.delete_record(text, uuid), public.delete_records(text, uuid[]), public.clear_farm_data(uuid, text) from anon, public;
grant execute on function public.delete_record(text, uuid), public.delete_records(text, uuid[]), public.clear_farm_data(uuid, text) to authenticated;
