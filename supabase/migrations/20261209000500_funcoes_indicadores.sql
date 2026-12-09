-- =============================================================================
-- AgroGestão 360 — Migration 0500: Funções de negócio (transacionais), views de
-- indicadores e dashboard. Fórmulas documentadas em docs/INDICADORES.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Sessão / contexto
-- -----------------------------------------------------------------------------

-- US-001: registra último acesso (chamado após login bem-sucedido)
create or replace function public.register_access()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_profile public.profiles; v_tenant_active boolean;
begin
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null then
    return jsonb_build_object('ok', false, 'reason', 'perfil_inexistente');
  end if;
  select active into v_tenant_active from public.tenants where id = v_profile.tenant_id;
  if not v_profile.active or v_profile.deleted_at is not null
     or (v_profile.tenant_id is not null and coalesce(v_tenant_active, false) = false) then
    return jsonb_build_object('ok', false, 'reason', 'usuario_inativo');
  end if;
  perform set_config('app.internal_update', 'on', true);
  update public.profiles set last_access_at = now() where id = auth.uid();
  perform set_config('app.internal_update', 'off', true);
  insert into public.audit_logs (tenant_id, table_name, record_id, action, user_id)
  values (v_profile.tenant_id, 'profiles', v_profile.id, 'LOGIN', v_profile.id);
  return jsonb_build_object('ok', true);
end $$;

-- US-003: grava a fazenda ativa (null = visão consolidada)
create or replace function public.set_active_farm(p_farm_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_farm_id is not null and not public.has_farm_access(p_farm_id) then
    raise exception 'Fazenda não autorizada.' using errcode = '42501';
  end if;
  perform set_config('app.internal_update', 'on', true);
  update public.profiles set active_farm_id = p_farm_id where id = auth.uid();
  perform set_config('app.internal_update', 'off', true);
end $$;

-- -----------------------------------------------------------------------------
-- US-010: movimentação de animais entre lotes (transacional, em lote)
-- -----------------------------------------------------------------------------
create or replace function public.move_animals(
  p_animal_ids uuid[], p_to_lot_id uuid, p_movement_date date default current_date, p_reason text default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_farm uuid; v_lot_active boolean; v_batch uuid := gen_random_uuid(); v_count int := 0; r record;
begin
  if p_animal_ids is null or array_length(p_animal_ids, 1) is null then
    raise exception 'Selecione ao menos um animal.' using errcode = '22023';
  end if;
  if p_movement_date is null or p_movement_date > current_date then
    raise exception 'Data da movimentação inválida (não pode ser futura).' using errcode = '22023';
  end if;
  select farm_id, active into v_farm, v_lot_active from public.lots where id = p_to_lot_id and deleted_at is null;
  if v_farm is null or not public.has_farm_access(v_farm) then
    raise exception 'Lote de destino não encontrado.' using errcode = '22023';
  end if;
  if not v_lot_active then
    raise exception 'O lote de destino está inativo.' using errcode = '22023';
  end if;
  if not public.has_permission('movements.write', v_farm) then
    raise exception 'Sem permissão para movimentar animais nesta fazenda.' using errcode = '42501';
  end if;

  for r in select a.id, a.lot_id, a.farm_id, a.status, a.ear_tag
             from public.animals a
            where a.id = any(p_animal_ids) and a.deleted_at is null
            for update
  loop
    if r.farm_id <> v_farm then
      raise exception 'O animal % pertence a outra fazenda.', r.ear_tag using errcode = '22023';
    end if;
    if r.status <> 'ativo' then
      raise exception 'O animal % não está ativo.', r.ear_tag using errcode = '22023';
    end if;
    if r.lot_id is not distinct from p_to_lot_id then
      continue; -- já está no lote de destino
    end if;
    insert into public.animal_movements (farm_id, animal_id, from_lot_id, to_lot_id, movement_date, reason, batch_id)
    values (v_farm, r.id, r.lot_id, p_to_lot_id, p_movement_date, nullif(trim(p_reason), ''), v_batch);
    update public.animals set lot_id = p_to_lot_id where id = r.id;
    v_count := v_count + 1;
  end loop;

  if v_count = 0 and (select count(*) from public.animals where id = any(p_animal_ids) and deleted_at is null) = 0 then
    raise exception 'Nenhum animal encontrado.' using errcode = '22023';
  end if;
  return v_count;
end $$;

-- -----------------------------------------------------------------------------
-- US-011/US-012: registro de pesagem com validação e idempotência
-- -----------------------------------------------------------------------------
create or replace function public.register_weighing(
  p_animal_id uuid, p_weight_kg numeric, p_weighed_at timestamptz default now(),
  p_source text default 'manual', p_equipment_id uuid default null, p_rfid_read text default null,
  p_client_request_id uuid default null, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_existing uuid; v_animal record; v_min numeric; v_max numeric; v_id uuid;
begin
  select a.id, a.farm_id, a.tenant_id, a.status, a.ear_tag into v_animal
    from public.animals a where a.id = p_animal_id and a.deleted_at is null;
  if v_animal.id is null or not public.has_farm_access(v_animal.farm_id) then
    raise exception 'Animal não encontrado.' using errcode = '22023';
  end if;
  if not public.has_permission('weighings.write', v_animal.farm_id) then
    raise exception 'Sem permissão para registrar pesagens nesta fazenda.' using errcode = '42501';
  end if;
  if p_client_request_id is not null then
    select id into v_existing from public.weighings
     where tenant_id = v_animal.tenant_id and client_request_id = p_client_request_id;
    if v_existing is not null then return v_existing; end if;  -- idempotente
  end if;
  if v_animal.status <> 'ativo' then
    raise exception 'O animal % não está ativo.', v_animal.ear_tag using errcode = '22023';
  end if;
  select coalesce((settings ->> 'peso_minimo_kg')::numeric, 1), coalesce((settings ->> 'peso_maximo_kg')::numeric, 2000)
    into v_min, v_max from public.tenant_settings where tenant_id = v_animal.tenant_id;
  if p_weight_kg is null or p_weight_kg < coalesce(v_min, 1) or p_weight_kg > coalesce(v_max, 2000) then
    raise exception 'Peso fora da faixa permitida (% a % kg).', coalesce(v_min, 1), coalesce(v_max, 2000) using errcode = '22023';
  end if;
  if coalesce(p_weighed_at, now()) > now() + interval '5 minutes' then
    raise exception 'A data da pesagem não pode ser futura.' using errcode = '22023';
  end if;
  if p_source not in ('manual', 'simulador', 'balanca_tcp', 'balanca_bluetooth', 'importacao') then
    raise exception 'Origem de pesagem inválida.' using errcode = '22023';
  end if;
  if p_equipment_id is not null and not exists (
       select 1 from public.equipment where id = p_equipment_id and farm_id = v_animal.farm_id and deleted_at is null) then
    raise exception 'Equipamento inválido para esta fazenda.' using errcode = '22023';
  end if;

  insert into public.weighings (farm_id, animal_id, weight_kg, weighed_at, source, equipment_id, rfid_read, client_request_id, notes)
  values (v_animal.farm_id, p_animal_id, round(p_weight_kg, 2), coalesce(p_weighed_at, now()), p_source,
          p_equipment_id, nullif(upper(trim(p_rfid_read)), ''), p_client_request_id, nullif(trim(p_notes), ''))
  returning id into v_id;
  return v_id;
end $$;

-- -----------------------------------------------------------------------------
-- US-018: entrada de animais no confinamento (transacional; capacidade validada)
-- -----------------------------------------------------------------------------
create or replace function public.feedlot_add_animals(
  p_feedlot_lot_id uuid, p_entry_date date, p_animal_ids uuid[], p_entry_weights numeric[])
returns int language plpgsql security definer set search_path = public as $$
declare
  v_lot record; v_capacity int; v_occupied int; v_n int; i int; v_animal record;
begin
  v_n := coalesce(array_length(p_animal_ids, 1), 0);
  if v_n = 0 then raise exception 'Selecione ao menos um animal.' using errcode = '22023'; end if;
  if v_n <> coalesce(array_length(p_entry_weights, 1), 0) then
    raise exception 'Informe o peso de entrada de todos os animais.' using errcode = '22023';
  end if;
  if p_entry_date is null or p_entry_date > current_date then
    raise exception 'Data de entrada inválida (não pode ser futura).' using errcode = '22023';
  end if;
  select fl.*, p.capacity into v_lot
    from public.feedlot_lots fl join public.pens p on p.id = fl.pen_id
   where fl.id = p_feedlot_lot_id and fl.deleted_at is null;
  if v_lot.id is null or not public.has_farm_access(v_lot.farm_id) then
    raise exception 'Lote de confinamento não encontrado.' using errcode = '22023';
  end if;
  if not public.has_permission('feedlot.entry', v_lot.farm_id) then
    raise exception 'Sem permissão para inserir animais no confinamento.' using errcode = '42501';
  end if;
  perform 1 from public.pens where id = v_lot.pen_id for update;
  select count(*) into v_occupied from public.feedlot_animals fa join public.feedlot_lots fl on fl.id = fa.feedlot_lot_id
   where fl.pen_id = v_lot.pen_id and fa.exit_date is null and fa.deleted_at is null;
  if v_occupied + v_n > v_lot.capacity then
    raise exception 'Capacidade do curral excedida: capacidade %, ocupação atual %, tentando incluir %.',
      v_lot.capacity, v_occupied, v_n using errcode = '23514';
  end if;

  for i in 1..v_n loop
    select id, farm_id, status, ear_tag into v_animal from public.animals
     where id = p_animal_ids[i] and deleted_at is null for update;
    if v_animal.id is null or v_animal.farm_id <> v_lot.farm_id then
      raise exception 'Animal inválido ou de outra fazenda.' using errcode = '22023';
    end if;
    if v_animal.status <> 'ativo' then
      raise exception 'O animal % não está ativo.', v_animal.ear_tag using errcode = '22023';
    end if;
    if exists (select 1 from public.feedlot_animals where animal_id = v_animal.id and exit_date is null and deleted_at is null) then
      raise exception 'O animal % já está em um lote de confinamento ativo.', v_animal.ear_tag using errcode = '23505';
    end if;
    if p_entry_weights[i] is null or p_entry_weights[i] <= 0 or p_entry_weights[i] > 2000 then
      raise exception 'Peso de entrada inválido para o animal %.', v_animal.ear_tag using errcode = '22023';
    end if;
    insert into public.feedlot_animals (farm_id, feedlot_lot_id, animal_id, entry_date, entry_weight_kg)
    values (v_lot.farm_id, v_lot.id, v_animal.id, p_entry_date, round(p_entry_weights[i], 2));
    -- o peso de entrada também compõe o histórico de pesagens do animal
    insert into public.weighings (farm_id, animal_id, weight_kg, weighed_at, source, notes)
    values (v_lot.farm_id, v_animal.id, round(p_entry_weights[i], 2), p_entry_date::timestamptz + interval '8 hours',
            'entrada_confinamento', 'Entrada no lote de confinamento ' || v_lot.code);
  end loop;
  return v_n;
end $$;

-- Saída individual do confinamento (auxiliar ao controle de ocupação)
create or replace function public.feedlot_remove_animal(p_feedlot_animal_id uuid, p_exit_date date, p_exit_weight_kg numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_fa record;
begin
  select * into v_fa from public.feedlot_animals where id = p_feedlot_animal_id and deleted_at is null and exit_date is null for update;
  if v_fa.id is null or not public.has_farm_access(v_fa.farm_id) then
    raise exception 'Registro de confinamento não encontrado ou já encerrado.' using errcode = '22023';
  end if;
  if not public.has_permission('feedlot.entry', v_fa.farm_id) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if p_exit_date is null or p_exit_date < v_fa.entry_date or p_exit_date > current_date then
    raise exception 'Data de saída inválida.' using errcode = '22023';
  end if;
  update public.feedlot_animals set exit_date = p_exit_date, exit_weight_kg = p_exit_weight_kg where id = v_fa.id;
  if p_exit_weight_kg is not null then
    insert into public.weighings (farm_id, animal_id, weight_kg, weighed_at, source, notes)
    values (v_fa.farm_id, v_fa.animal_id, round(p_exit_weight_kg, 2), p_exit_date::timestamptz + interval '8 hours', 'manual', 'Saída do confinamento');
  end if;
end $$;

-- Encerramento do lote de confinamento: registra saída dos animais remanescentes
create or replace function public.feedlot_close_lot(p_feedlot_lot_id uuid, p_end_date date)
returns int language plpgsql security definer set search_path = public as $$
declare v_lot record; v_n int;
begin
  select * into v_lot from public.feedlot_lots where id = p_feedlot_lot_id and deleted_at is null for update;
  if v_lot.id is null or not public.has_farm_access(v_lot.farm_id) then
    raise exception 'Lote de confinamento não encontrado.' using errcode = '22023';
  end if;
  if not public.has_permission('feedlot.manage', v_lot.farm_id) then
    raise exception 'Sem permissão para encerrar lotes.' using errcode = '42501';
  end if;
  if v_lot.status <> 'ativo' then raise exception 'O lote já está encerrado.' using errcode = '22023'; end if;
  if p_end_date is null or p_end_date < v_lot.start_date or p_end_date > current_date then
    raise exception 'Data de encerramento inválida.' using errcode = '22023';
  end if;
  update public.feedlot_animals set exit_date = greatest(p_end_date, entry_date)
   where feedlot_lot_id = v_lot.id and exit_date is null and deleted_at is null;
  get diagnostics v_n = row_count;
  update public.feedlot_lots set status = 'encerrado', end_date = p_end_date where id = v_lot.id;
  return v_n;
end $$;

-- =============================================================================
-- Views (security_invoker: respeitam o RLS do usuário)
-- =============================================================================

-- Desempenho individual: primeira e última pesagem, ganho e GMD
create or replace view public.v_animal_performance with (security_invoker = true) as
select a.id as animal_id, a.tenant_id, a.farm_id,
       f.weight_kg  as first_weight_kg, f.weighed_at as first_weighed_at,
       l.weight_kg  as last_weight_kg,  l.weighed_at as last_weighed_at,
       c.n          as weighings_count,
       (l.weight_kg - f.weight_kg) as total_gain_kg,
       (l.weighed_at::date - f.weighed_at::date) as days_between,
       case when (l.weighed_at::date - f.weighed_at::date) > 0
            then round((l.weight_kg - f.weight_kg) / (l.weighed_at::date - f.weighed_at::date), 3) end as gmd_kg
  from public.animals a
  left join lateral (select weight_kg, weighed_at from public.weighings w
                      where w.animal_id = a.id and w.deleted_at is null order by weighed_at asc limit 1) f on true
  left join lateral (select weight_kg, weighed_at from public.weighings w
                      where w.animal_id = a.id and w.deleted_at is null order by weighed_at desc limit 1) l on true
  left join lateral (select count(*)::int n from public.weighings w where w.animal_id = a.id and w.deleted_at is null) c on true
 where a.deleted_at is null;

-- Listagem/pesquisa de animais com dados relacionados (US-007)
create or replace view public.v_animals with (security_invoker = true) as
select a.*, fm.name as farm_name, fm.code as farm_code,
       c.name as category_name, l.code as lot_code, l.name as lot_name,
       fa.feedlot_lot_id as active_feedlot_lot_id, fl.code as active_feedlot_lot_code,
       case when a.birth_date is not null then (extract(year from age(current_date, a.birth_date)) * 12
                                              + extract(month from age(current_date, a.birth_date)))::int end as age_months
  from public.animals a
  join public.farms fm on fm.id = a.farm_id
  join public.animal_categories c on c.id = a.category_id
  left join public.lots l on l.id = a.lot_id
  left join public.feedlot_animals fa on fa.animal_id = a.id and fa.exit_date is null and fa.deleted_at is null
  left join public.feedlot_lots fl on fl.id = fa.feedlot_lot_id
 where a.deleted_at is null;

-- Resumo de lotes de manejo
create or replace view public.v_lot_summary with (security_invoker = true) as
select l.id, l.tenant_id, l.farm_id, l.code, l.name, l.category_id, l.active, l.description, l.row_version,
       l.created_at, fm.name as farm_name, c.name as category_name,
       count(a.id) filter (where a.status = 'ativo')::int as head_count,
       round(avg(a.last_weight_kg) filter (where a.status = 'ativo'), 2) as avg_weight_kg
  from public.lots l
  join public.farms fm on fm.id = l.farm_id
  left join public.animal_categories c on c.id = l.category_id
  left join public.animals a on a.lot_id = l.id and a.deleted_at is null
 where l.deleted_at is null
 group by l.id, fm.name, c.name;

-- Ocupação de currais
create or replace view public.v_pen_occupancy with (security_invoker = true) as
select p.id, p.tenant_id, p.farm_id, p.code, p.name, p.capacity, p.area_m2, p.trough_length_m, p.active, p.row_version,
       fm.name as farm_name,
       fl.id as active_lot_id, fl.code as active_lot_code,
       coalesce(occ.n, 0)::int as occupied,
       round(100.0 * coalesce(occ.n, 0) / p.capacity, 1) as occupancy_pct
  from public.pens p
  join public.farms fm on fm.id = p.farm_id
  left join public.feedlot_lots fl on fl.pen_id = p.id and fl.status = 'ativo' and fl.deleted_at is null
  left join lateral (select count(*) n from public.feedlot_animals fa join public.feedlot_lots fl2 on fl2.id = fa.feedlot_lot_id
                      where fl2.pen_id = p.id and fa.exit_date is null and fa.deleted_at is null) occ on true
 where p.deleted_at is null;

-- Indicadores por lote de confinamento (US-020)
create or replace view public.v_feedlot_lot_indicators with (security_invoker = true) as
with animals_lot as (
  select fa.feedlot_lot_id, fa.animal_id, fa.entry_date, fa.entry_weight_kg, fa.exit_date,
         coalesce(fa.exit_date, current_date) as ref_date,
         lw.weight_kg as last_weight_kg, lw.weighed_at::date as last_weighed_on
    from public.feedlot_animals fa
    left join lateral (select w.weight_kg, w.weighed_at from public.weighings w
                        where w.animal_id = fa.animal_id and w.deleted_at is null
                          and w.weighed_at::date >= fa.entry_date
                          and (fa.exit_date is null or w.weighed_at::date <= fa.exit_date)
                        order by w.weighed_at desc limit 1) lw on true
   where fa.deleted_at is null
), per_lot as (
  select feedlot_lot_id,
         count(*) filter (where exit_date is null)::int as active_heads,
         count(*)::int as total_heads,
         round(avg(entry_weight_kg), 2) as avg_entry_weight_kg,
         round(avg(coalesce(last_weight_kg, entry_weight_kg)) filter (where exit_date is null), 2) as avg_current_weight_kg,
         round(avg(ref_date - entry_date) filter (where exit_date is null), 1) as avg_days_on_feed,
         round(avg((last_weight_kg - entry_weight_kg) / nullif(last_weighed_on - entry_date, 0))
               filter (where last_weighed_on > entry_date), 3) as gmd_kg
    from animals_lot group by feedlot_lot_id
), daily as (
  select feedlot_lot_id, feeding_date, sum(quantity_kg) as qty, max(head_count) as heads
    from public.feedings where deleted_at is null group by feedlot_lot_id, feeding_date
), consumption as (
  select feedlot_lot_id, sum(qty) as total_feed_kg, count(*)::int as feeding_days,
         round(sum(qty) / nullif(sum(heads), 0), 2) as avg_consumption_kg_head_day
    from daily group by feedlot_lot_id
)
select fl.id, fl.tenant_id, fl.farm_id, fl.code, fl.status, fl.start_date, fl.expected_end_date, fl.end_date,
       fl.pen_id, p.code as pen_code, p.capacity as pen_capacity, fl.diet_id, d.name as diet_name,
       fl.target_weight_kg, fl.notes, fl.row_version, fm.name as farm_name,
       coalesce(pl.active_heads, 0) as active_heads, coalesce(pl.total_heads, 0) as total_heads,
       pl.avg_entry_weight_kg, pl.avg_current_weight_kg, pl.avg_days_on_feed, pl.gmd_kg,
       coalesce(c.total_feed_kg, 0) as total_feed_kg, coalesce(c.feeding_days, 0) as feeding_days,
       c.avg_consumption_kg_head_day,
       (coalesce(fl.end_date, current_date) - fl.start_date) as lot_days
  from public.feedlot_lots fl
  join public.pens p on p.id = fl.pen_id
  join public.farms fm on fm.id = fl.farm_id
  left join public.diets d on d.id = fl.diet_id
  left join per_lot pl on pl.feedlot_lot_id = fl.id
  left join consumption c on c.feedlot_lot_id = fl.id
 where fl.deleted_at is null;

-- Histórico sanitário consolidado por animal
create or replace view public.v_health_history with (security_invoker = true) as
select v.id, v.tenant_id, v.farm_id, v.animal_id, 'vacina'::text as kind, v.applied_at, hp.name as product_name,
       v.dose, v.responsible_name, v.next_dose_date as next_date, v.notes, v.created_at
  from public.vaccinations v join public.health_products hp on hp.id = v.product_id
 where v.deleted_at is null
union all
select d.id, d.tenant_id, d.farm_id, d.animal_id, 'vermifugo', d.applied_at, hp.name,
       d.dose, d.responsible_name, d.next_application_date, d.notes, d.created_at
  from public.dewormings d join public.health_products hp on hp.id = d.product_id
 where d.deleted_at is null;

grant select on public.v_animal_performance, public.v_animals, public.v_lot_summary, public.v_pen_occupancy,
  public.v_feedlot_lot_indicators, public.v_health_history to authenticated;

-- =============================================================================
-- Dashboard (US-004, US-021, US-022) — RLS aplicado (security invoker)
-- =============================================================================
create or replace function public.dashboard_summary(
  p_farm_id uuid default null, p_start date default null, p_end date default null,
  p_lot_id uuid default null, p_category_id uuid default null)
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare
  v_start date := coalesce(p_start, current_date - interval '12 months');
  v_end   date := coalesce(p_end, current_date);
  v_result jsonb;
begin
  with farms_f as (
    select id, name, code, total_area_ha, planted_area_ha from public.farms
     where deleted_at is null and active and (p_farm_id is null or id = p_farm_id)
  ), animals_f as (
    select a.* from public.animals a join farms_f f on f.id = a.farm_id
     where a.deleted_at is null and a.status = 'ativo'
       and (p_lot_id is null or a.lot_id = p_lot_id)
       and (p_category_id is null or a.category_id = p_category_id)
  ), weigh_period as (
    select w.animal_id, w.weight_kg, w.weighed_at from public.weighings w join animals_f a on a.id = w.animal_id
     where w.deleted_at is null and w.weighed_at::date between v_start and v_end
  ), gmd_animal as (
    select animal_id,
           (array_agg(weight_kg order by weighed_at desc))[1] - (array_agg(weight_kg order by weighed_at asc))[1] as gain,
           max(weighed_at)::date - min(weighed_at)::date as days
      from weigh_period group by animal_id having count(*) >= 2
  ), feedlot_f as (
    select fa.* from public.feedlot_animals fa join animals_f a on a.id = fa.animal_id
     where fa.deleted_at is null and fa.exit_date is null
  ), pens_f as (
    select p.* from public.v_pen_occupancy p join farms_f f on f.id = p.farm_id where p.active
  ), feed_daily as (
    select fe.feedlot_lot_id, fe.feeding_date, sum(fe.quantity_kg) qty, max(fe.head_count) heads
      from public.feedings fe join farms_f f on f.id = fe.farm_id
     where fe.deleted_at is null and fe.feeding_date between v_start and v_end
     group by fe.feedlot_lot_id, fe.feeding_date
  )
  select jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'total_farms',         (select count(*) from farms_f),
    'total_area_ha',       (select coalesce(sum(total_area_ha), 0) from farms_f),
    'planted_area_ha',     (select coalesce(sum(planted_area_ha), 0) from farms_f),
    'total_animals',       (select count(*) from animals_f),
    'total_lots',          (select count(*) from public.lots l join farms_f f on f.id = l.farm_id where l.deleted_at is null and l.active),
    'avg_weight_kg',       (select round(avg(last_weight_kg), 1) from animals_f where last_weight_kg is not null),
    'weighed_animals',     (select count(*) from animals_f where last_weight_kg is not null),
    'gmd_kg',              (select round(avg(gain / days), 3) from gmd_animal where days > 0),
    'gmd_sample',          (select count(*) from gmd_animal where days > 0),
    'mortality',           jsonb_build_object('available', false,
                             'reason', 'O backlog do MVP não contempla processo de registro de óbitos.'),
    'confined_animals',    (select count(*) from feedlot_f),
    'active_feedlot_lots', (select count(*) from public.feedlot_lots fl join farms_f f on f.id = fl.farm_id
                             where fl.deleted_at is null and fl.status = 'ativo'),
    'pen_capacity',        (select coalesce(sum(capacity), 0) from pens_f),
    'pen_occupied',        (select coalesce(sum(occupied), 0) from pens_f),
    'pen_occupancy_pct',   (select round(100.0 * sum(occupied) / nullif(sum(capacity), 0), 1) from pens_f),
    'avg_days_on_feed',    (select round(avg(current_date - entry_date), 1) from feedlot_f),
    'avg_consumption_kg_head_day', (select round(sum(qty) / nullif(sum(heads), 0), 2) from feed_daily),
    'weight_evolution',    (select coalesce(jsonb_agg(x order by x.month), '[]'::jsonb) from (
                              select to_char(date_trunc('month', weighed_at), 'YYYY-MM') as month,
                                     round(avg(weight_kg), 1) as avg_weight_kg, count(*) as weighings
                                from weigh_period group by 1) x),
    'by_category',         (select coalesce(jsonb_agg(x order by x.total desc), '[]'::jsonb) from (
                              select c.name, count(*) as total from animals_f a
                                join public.animal_categories c on c.id = a.category_id group by c.name) x),
    'by_farm',             (select coalesce(jsonb_agg(x order by x.total desc), '[]'::jsonb) from (
                              select f.name, count(a.id) as total from farms_f f
                                left join animals_f a on a.farm_id = f.id group by f.name) x),
    'upcoming_doses',      (select count(*) from public.vaccinations v join animals_f a on a.id = v.animal_id
                             where v.deleted_at is null and v.next_dose_date between current_date and current_date + 30)
  ) into v_result;
  return v_result;
end $$;
grant execute on function public.dashboard_summary(uuid, date, date, uuid, uuid) to authenticated;

grant execute on function public.register_access(), public.set_active_farm(uuid),
  public.move_animals(uuid[], uuid, date, text),
  public.register_weighing(uuid, numeric, timestamptz, text, uuid, text, uuid, text),
  public.feedlot_add_animals(uuid, date, uuid[], numeric[]),
  public.feedlot_remove_animal(uuid, date, numeric),
  public.feedlot_close_lot(uuid, date) to authenticated;
revoke execute on function public.register_access(), public.set_active_farm(uuid),
  public.move_animals(uuid[], uuid, date, text),
  public.register_weighing(uuid, numeric, timestamptz, text, uuid, text, uuid, text),
  public.feedlot_add_animals(uuid, date, uuid[], numeric[]),
  public.feedlot_remove_animal(uuid, date, numeric),
  public.feedlot_close_lot(uuid, date),
  public.dashboard_summary(uuid, date, date, uuid, uuid) from anon, public;
