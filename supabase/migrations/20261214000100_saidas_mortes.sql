-- =============================================================================
-- AgroGestão 360 — Migration 20261214-0100: Saídas e mortes de animais,
-- mortalidade no dashboard (US-021), operações em lote (pesagem e importação)
-- e agenda sanitária. Extensões aprovadas em 14/12/2026 (ver BACKLOG.md, EXT-01..03).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Permissão nova: registrar saídas (venda, morte, perda...) e estornar
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module, description) values
  ('exits.write', 'Pecuária', 'Registrar saídas de animais (venda, morte, perda) e estornar registros');

insert into public.role_permissions (role_code, permission_code)
select r, 'exits.write' from unnest(array['owner', 'farm_admin', 'manager', 'veterinarian', 'field_operator']) r;

-- Saída é uma operação que exige a fazenda ativa (já é o comportamento padrão de has_permission)

-- -----------------------------------------------------------------------------
-- Tabela de saídas
-- -----------------------------------------------------------------------------
create table public.animal_exits (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id),
  farm_id            uuid not null,
  animal_id          uuid not null,
  exit_type          text not null check (exit_type in ('venda', 'morte', 'perda', 'transferencia', 'outro')),
  exit_date          date not null,
  cause              text check (cause is null or length(trim(cause)) between 2 and 200),   -- causa da morte/perda
  destination        text check (destination is null or length(trim(destination)) <= 200),  -- comprador / destino
  weight_kg          numeric(8,2) check (weight_kg is null or (weight_kg > 0 and weight_kg <= 2000)),
  lot_id             uuid,                    -- lote do animal no momento da saída (histórico)
  previous_status    text not null default 'ativo',
  batch_id           uuid,                    -- agrupa saídas registradas na mesma operação
  client_request_id  uuid,                    -- idempotência (reenvio / offline)
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid,
  updated_by         uuid,
  row_version        int not null default 1,
  sync_updated_at    timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint animal_exits_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint animal_exits_lot_fk foreign key (lot_id, farm_id) references public.lots(id, farm_id),
  constraint animal_exits_date_chk check (exit_date <= current_date + 1),
  constraint animal_exits_cause_chk check (exit_type not in ('morte', 'perda') or cause is not null)
);
comment on table public.animal_exits is 'Saídas do rebanho (venda, morte, perda, transferência externa). Estorno = exclusão lógica.';
-- um animal só pode ter uma saída vigente
create unique index animal_exits_one_active_uk on public.animal_exits(animal_id) where deleted_at is null;
create unique index animal_exits_idem_uk on public.animal_exits(tenant_id, client_request_id, animal_id) where client_request_id is not null;
create index animal_exits_farm_date_idx on public.animal_exits(farm_id, exit_date desc) where deleted_at is null;
create index animal_exits_sync_idx on public.animal_exits(tenant_id, sync_updated_at);
select public.apply_standard_triggers('public.animal_exits', true, true);

alter table public.animal_exits enable row level security;
alter table public.animal_exits force row level security;
create policy animal_exits_select on public.animal_exits for select to authenticated
  using (public.has_farm_access(farm_id));
create policy animal_exits_insert on public.animal_exits for insert to authenticated
  with check (public.has_permission('exits.write', farm_id));
create policy animal_exits_update on public.animal_exits for update to authenticated
  using (public.has_permission('exits.write', farm_id))
  with check (public.has_permission('exits.write', farm_id));
revoke all on public.animal_exits from anon;
grant select, insert, update on public.animal_exits to authenticated;

-- Status do animal correspondente a cada tipo de saída
create or replace function public.exit_status(p_exit_type text)
returns text language sql immutable as $$
  select case p_exit_type
           when 'venda' then 'vendido'
           when 'morte' then 'morto'
           when 'transferencia' then 'transferido'
           else 'inativo' end
$$;

-- -----------------------------------------------------------------------------
-- RPC: registrar saídas (um ou vários animais, transacional)
-- -----------------------------------------------------------------------------
create or replace function public.register_exits(
  p_animal_ids uuid[], p_exit_type text, p_exit_date date,
  p_cause text default null, p_destination text default null, p_notes text default null,
  p_weights numeric[] default null, p_client_request_id uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_n int; v_farm uuid; v_batch uuid := gen_random_uuid(); i int; r record; v_w numeric; v_count int := 0;
begin
  v_n := coalesce(array_length(p_animal_ids, 1), 0);
  if v_n = 0 then raise exception 'Selecione ao menos um animal.' using errcode = '22023'; end if;
  if v_n > 1000 then raise exception 'Registre no máximo 1.000 saídas por operação.' using errcode = '22023'; end if;
  if p_exit_type is null or p_exit_type not in ('venda', 'morte', 'perda', 'transferencia', 'outro') then
    raise exception 'Tipo de saída inválido.' using errcode = '22023';
  end if;
  if p_exit_date is null or p_exit_date > current_date then
    raise exception 'Data da saída inválida (não pode ser futura).' using errcode = '22023';
  end if;
  if p_exit_type in ('morte', 'perda') and coalesce(length(trim(p_cause)), 0) < 2 then
    raise exception 'Informe a causa da %.', case p_exit_type when 'morte' then 'morte' else 'perda' end using errcode = '22023';
  end if;
  if p_weights is not null and coalesce(array_length(p_weights, 1), 0) not in (0, v_n) then
    raise exception 'Quantidade de pesos diferente da quantidade de animais.' using errcode = '22023';
  end if;

  -- idempotência: o mesmo pedido reenviado não duplica registros
  if p_client_request_id is not null and exists (
       select 1 from public.animal_exits where client_request_id = p_client_request_id and animal_id = any(p_animal_ids)) then
    return (select count(*) from public.animal_exits where client_request_id = p_client_request_id and deleted_at is null);
  end if;

  for i in 1..v_n loop
    select a.id, a.farm_id, a.status, a.ear_tag, a.lot_id, a.deleted_at into r
      from public.animals a where a.id = p_animal_ids[i] for update;
    if r.id is null or r.deleted_at is not null or not public.has_farm_access(r.farm_id) then
      raise exception 'Animal não encontrado.' using errcode = '22023';
    end if;
    if v_farm is null then
      v_farm := r.farm_id;
      if not public.has_permission('exits.write', v_farm) then
        raise exception 'Sem permissão para registrar saídas nesta fazenda.' using errcode = '42501';
      end if;
    elsif r.farm_id <> v_farm then
      raise exception 'Todos os animais devem ser da mesma fazenda (animal %).', r.ear_tag using errcode = '22023';
    end if;
    if r.status <> 'ativo' then
      raise exception 'O animal % não está ativo.', r.ear_tag using errcode = '22023';
    end if;
    v_w := case when p_weights is not null and array_length(p_weights, 1) = v_n then p_weights[i] end;
    if v_w is not null and (v_w <= 0 or v_w > 2000) then
      raise exception 'Peso de saída inválido para o animal %.', r.ear_tag using errcode = '22023';
    end if;
    if exists (select 1 from public.feedlot_animals fa where fa.animal_id = r.id and fa.exit_date is null
                 and fa.deleted_at is null and fa.entry_date > p_exit_date) then
      raise exception 'A data da saída do animal % é anterior à entrada no confinamento.', r.ear_tag using errcode = '22023';
    end if;

    insert into public.animal_exits (farm_id, animal_id, exit_type, exit_date, cause, destination, weight_kg,
                                     lot_id, previous_status, batch_id, client_request_id, notes)
    values (r.farm_id, r.id, p_exit_type, p_exit_date, nullif(trim(p_cause), ''), nullif(trim(p_destination), ''),
            round(v_w, 2), r.lot_id, r.status, v_batch, p_client_request_id, nullif(trim(p_notes), ''));
    -- encerra a permanência no confinamento (libera a vaga do curral)
    update public.feedlot_animals set exit_date = p_exit_date, exit_weight_kg = coalesce(round(v_w, 2), exit_weight_kg)
     where animal_id = r.id and exit_date is null and deleted_at is null;
    update public.animals set status = public.exit_status(p_exit_type) where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Estorno de uma saída lançada por engano: exclusão lógica + animal volta a ficar ativo.
-- A permanência no confinamento encerrada pela saída não é reaberta automaticamente.
create or replace function public.cancel_exit(p_exit_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_e record; v_status text;
begin
  select * into v_e from public.animal_exits where id = p_exit_id and deleted_at is null for update;
  if v_e.id is null or not public.has_farm_access(v_e.farm_id) then
    raise exception 'Registro de saída não encontrado ou já estornado.' using errcode = '22023';
  end if;
  if not public.has_permission('exits.write', v_e.farm_id) then
    raise exception 'Sem permissão para estornar saídas nesta fazenda.' using errcode = '42501';
  end if;
  select status into v_status from public.animals where id = v_e.animal_id for update;
  if v_status = 'ativo' then
    raise exception 'O animal já está ativo.' using errcode = '22023';
  end if;
  update public.animal_exits set deleted_at = now() where id = v_e.id;
  update public.animals set status = 'ativo' where id = v_e.animal_id;
end $$;

-- Listagem de saídas com dados do animal
create or replace view public.v_animal_exits with (security_invoker = true) as
select e.id, e.tenant_id, e.farm_id, e.animal_id, e.exit_type, e.exit_date, e.cause, e.destination, e.weight_kg,
       e.lot_id, e.notes, e.batch_id, e.created_at, e.row_version,
       a.ear_tag, a.rfid, a.sex, a.category_id, c.name as category_name, l.code as lot_code, fm.name as farm_name, fm.code as farm_code
  from public.animal_exits e
  join public.animals a on a.id = e.animal_id
  join public.animal_categories c on c.id = a.category_id
  join public.farms fm on fm.id = e.farm_id
  left join public.lots l on l.id = e.lot_id
 where e.deleted_at is null;
grant select on public.v_animal_exits to authenticated;

-- -----------------------------------------------------------------------------
-- RPC: pesagem em lote (mesma validação de register_weighing, tudo ou nada)
-- Idempotência por item derivada do identificador da operação + animal.
-- -----------------------------------------------------------------------------
create or replace function public.register_weighings(
  p_animal_ids uuid[], p_weights numeric[], p_weighed_at timestamptz default now(),
  p_client_request_id uuid default null, p_notes text default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_n int; i int; v_req uuid := coalesce(p_client_request_id, gen_random_uuid());
begin
  v_n := coalesce(array_length(p_animal_ids, 1), 0);
  if v_n = 0 then raise exception 'Informe o peso de ao menos um animal.' using errcode = '22023'; end if;
  if v_n <> coalesce(array_length(p_weights, 1), 0) then
    raise exception 'Quantidade de pesos diferente da quantidade de animais.' using errcode = '22023';
  end if;
  if v_n > 1000 then raise exception 'Registre no máximo 1.000 pesagens por operação.' using errcode = '22023'; end if;
  for i in 1..v_n loop
    perform public.register_weighing(p_animal_ids[i], p_weights[i], p_weighed_at, 'manual', null, null,
                                     md5(v_req::text || p_animal_ids[i]::text)::uuid, p_notes);
  end loop;
  return v_n;
end $$;

-- -----------------------------------------------------------------------------
-- RPC: importação de animais por planilha (tudo ou nada; erro indica a linha)
-- p_rows: [{linha, brinco, rfid, nome, sexo, categoria, lote, raca, pelagem,
--           nascimento (AAAA-MM-DD), entrada, origem, peso, observacoes}]
-- -----------------------------------------------------------------------------
create or replace function public.import_animals(p_farm_id uuid, p_rows jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_tenant uuid; v_row jsonb; v_line int; v_cat uuid; v_cat_sex char(1); v_lot uuid; v_lot_active boolean;
  v_id uuid; v_sex char(1); v_tag text; v_entry date; v_birth date; v_weight numeric; v_count int := 0;
  v_constraint text;
begin
  select tenant_id into v_tenant from public.farms where id = p_farm_id and deleted_at is null;
  if v_tenant is null or not public.has_farm_access(p_farm_id) then
    raise exception 'Fazenda não encontrada.' using errcode = '22023';
  end if;
  if not public.has_permission('animals.write', p_farm_id) then
    raise exception 'Sem permissão para cadastrar animais nesta fazenda.' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'A planilha não possui linhas para importar.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_rows) > 2000 then
    raise exception 'Importe no máximo 2.000 animais por arquivo.' using errcode = '22023';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows) loop
    v_line := coalesce((v_row ->> 'linha')::int, v_count + 2);
    v_tag := upper(trim(coalesce(v_row ->> 'brinco', '')));
    if v_tag = '' then raise exception 'Linha %: brinco é obrigatório.', v_line using errcode = '22023'; end if;
    v_sex := upper(left(trim(coalesce(v_row ->> 'sexo', '')), 1));
    if v_sex not in ('M', 'F') then raise exception 'Linha %: sexo deve ser M ou F.', v_line using errcode = '22023'; end if;

    select id, sex into v_cat, v_cat_sex from public.animal_categories
     where deleted_at is null and active and (tenant_id is null or tenant_id = v_tenant)
       and (upper(code) = upper(trim(v_row ->> 'categoria')) or upper(name) = upper(trim(v_row ->> 'categoria')))
     order by tenant_id nulls last limit 1;
    if v_cat is null then
      raise exception 'Linha %: categoria "%" não encontrada.', v_line, coalesce(v_row ->> 'categoria', '') using errcode = '22023';
    end if;
    if v_cat_sex is not null and v_cat_sex <> v_sex then
      raise exception 'Linha %: a categoria não é compatível com o sexo do animal.', v_line using errcode = '22023';
    end if;

    v_lot := null;
    if coalesce(trim(v_row ->> 'lote'), '') <> '' then
      select id, active into v_lot, v_lot_active from public.lots
       where farm_id = p_farm_id and deleted_at is null and upper(code) = upper(trim(v_row ->> 'lote'));
      if v_lot is null then
        raise exception 'Linha %: lote "%" não existe nesta fazenda.', v_line, v_row ->> 'lote' using errcode = '22023';
      end if;
      if not v_lot_active then
        raise exception 'Linha %: o lote "%" está inativo.', v_line, v_row ->> 'lote' using errcode = '22023';
      end if;
    end if;

    v_birth := nullif(v_row ->> 'nascimento', '')::date;
    v_entry := coalesce(nullif(v_row ->> 'entrada', '')::date, current_date);
    if v_birth is not null and v_birth > current_date then
      raise exception 'Linha %: data de nascimento futura.', v_line using errcode = '22023';
    end if;
    if v_entry > current_date then
      raise exception 'Linha %: data de entrada futura.', v_line using errcode = '22023';
    end if;
    v_weight := nullif(v_row ->> 'peso', '')::numeric;
    if v_weight is not null and (v_weight <= 0 or v_weight > 2000) then
      raise exception 'Linha %: peso inválido.', v_line using errcode = '22023';
    end if;

    begin
      insert into public.animals (farm_id, ear_tag, rfid, name, sex, category_id, lot_id, breed, coat,
                                  birth_date, entry_date, origin, notes)
      values (p_farm_id, v_tag, nullif(trim(v_row ->> 'rfid'), ''), nullif(trim(v_row ->> 'nome'), ''), v_sex, v_cat, v_lot,
              nullif(trim(v_row ->> 'raca'), ''), nullif(trim(v_row ->> 'pelagem'), ''), v_birth, v_entry,
              coalesce(nullif(lower(trim(v_row ->> 'origem')), ''), 'outro'), nullif(trim(v_row ->> 'observacoes'), ''))
      returning id into v_id;
    exception
      when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        if v_constraint = 'animals_tenant_rfid_uk' then
          raise exception 'Linha %: o RFID % já está associado a outro animal.', v_line, v_row ->> 'rfid' using errcode = '23505';
        end if;
        raise exception 'Linha %: já existe um animal com o brinco % nesta fazenda.', v_line, v_tag using errcode = '23505';
      when check_violation then
        raise exception 'Linha %: dados inválidos (verifique RFID, origem e datas).', v_line using errcode = '22023';
    end;

    if v_weight is not null then
      insert into public.weighings (farm_id, animal_id, weight_kg, weighed_at, source, notes)
      values (p_farm_id, v_id, round(v_weight, 2), least(v_entry::timestamptz + interval '12 hours', now()), 'importacao',
              'Peso informado na importação de planilha');
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- -----------------------------------------------------------------------------
-- Agenda sanitária: próximas aplicações (vacinas e vermífugos) ainda pendentes,
-- agrupadas por data, produto e lote. "Pendente" = não houve nova aplicação do
-- mesmo produto no animal depois do registro que gerou a previsão.
-- -----------------------------------------------------------------------------
create or replace function public.health_agenda(p_farm_id uuid default null, p_days int default 30, p_overdue_days int default 60)
returns table (due_date date, kind text, product_id uuid, product_name text, farm_id uuid, farm_name text,
               lot_id uuid, lot_code text, animals int, overdue boolean, animal_ids uuid[])
language sql stable security invoker set search_path = public as $$
  with prev as (
    select v.animal_id, v.product_id, v.applied_at, v.next_dose_date as due, 'vacina'::text as kind
      from public.vaccinations v where v.deleted_at is null and v.next_dose_date is not null
    union all
    select d.animal_id, d.product_id, d.applied_at, d.next_application_date, 'vermifugo'
      from public.dewormings d where d.deleted_at is null and d.next_application_date is not null
  ), pending as (
    select p.* from prev p
     where p.due between current_date - p_overdue_days and current_date + p_days
       and not exists (select 1 from public.vaccinations v2 where p.kind = 'vacina' and v2.animal_id = p.animal_id
                          and v2.product_id = p.product_id and v2.applied_at > p.applied_at and v2.deleted_at is null)
       and not exists (select 1 from public.dewormings d2 where p.kind = 'vermifugo' and d2.animal_id = p.animal_id
                          and d2.product_id = p.product_id and d2.applied_at > p.applied_at and d2.deleted_at is null)
  )
  select pe.due, pe.kind, pe.product_id, hp.name, a.farm_id, fm.name, a.lot_id, l.code,
         count(distinct a.id)::int, pe.due < current_date, array_agg(distinct a.id)
    from pending pe
    join public.animals a on a.id = pe.animal_id and a.deleted_at is null and a.status = 'ativo'
    join public.farms fm on fm.id = a.farm_id
    join public.health_products hp on hp.id = pe.product_id
    left join public.lots l on l.id = a.lot_id
   where (p_farm_id is null or a.farm_id = p_farm_id)
   group by pe.due, pe.kind, pe.product_id, hp.name, a.farm_id, fm.name, a.lot_id, l.code
   order by pe.due, hp.name, l.code nulls last
   limit 200
$$;

-- -----------------------------------------------------------------------------
-- Dashboard: mortalidade passa a ser calculada (fórmula em docs/INDICADORES.md)
-- -----------------------------------------------------------------------------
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
  ), exits_f as (
    select e.* from public.animal_exits e
      join farms_f f on f.id = e.farm_id
      join public.animals a on a.id = e.animal_id
     where e.deleted_at is null and e.exit_date between v_start and v_end
       and (p_lot_id is null or e.lot_id = p_lot_id)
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
  ), mort as (
    select (select count(*) from exits_f where exit_type = 'morte') as deaths,
           (select count(*) from animals_f) + (select count(*) from exits_f) as base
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
    'mortality',           (select jsonb_build_object('available', true, 'deaths', deaths, 'base', base,
                                     'rate_pct', case when base > 0 then round(100.0 * deaths / base, 2) end) from mort),
    'exits_by_type',       (select coalesce(jsonb_object_agg(exit_type, n), '{}'::jsonb) from (
                              select exit_type, count(*) n from exits_f group by exit_type) x),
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

-- -----------------------------------------------------------------------------
-- Grants das novas funções
-- -----------------------------------------------------------------------------
revoke execute on function public.register_exits(uuid[], text, date, text, text, text, numeric[], uuid),
  public.cancel_exit(uuid), public.register_weighings(uuid[], numeric[], timestamptz, uuid, text),
  public.import_animals(uuid, jsonb), public.health_agenda(uuid, int, int), public.exit_status(text) from anon, public;
grant execute on function public.register_exits(uuid[], text, date, text, text, text, numeric[], uuid),
  public.cancel_exit(uuid), public.register_weighings(uuid[], numeric[], timestamptz, uuid, text),
  public.import_animals(uuid, jsonb), public.health_agenda(uuid, int, int), public.exit_status(text) to authenticated;
