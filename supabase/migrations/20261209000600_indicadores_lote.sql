-- =============================================================================
-- AgroGestão 360 — Migration 0600: indicadores de pesagem por lote (US-013)
-- Cálculo no banco para não depender de limites de linhas da API.
-- =============================================================================
create or replace function public.weighing_lot_indicators(
  p_farm_id uuid default null, p_start date default null, p_end date default null,
  p_lot_id uuid default null, p_category_id uuid default null)
returns table (
  lot_id uuid, lot_code text, farm_name text, head_count int, avg_weight_kg numeric,
  avg_gain_kg numeric, gmd_kg numeric, gmd_sample int, weighings int)
language sql stable security invoker set search_path = public as $$
  with a as (
    select an.id, an.lot_id, an.last_weight_kg, an.farm_id
      from public.animals an join public.farms f on f.id = an.farm_id and f.deleted_at is null
     where an.deleted_at is null and an.status = 'ativo'
       and (p_farm_id is null or an.farm_id = p_farm_id)
       and (p_lot_id is null or an.lot_id = p_lot_id)
       and (p_category_id is null or an.category_id = p_category_id)
  ), w as (
    select w.animal_id, w.weight_kg, w.weighed_at from public.weighings w join a on a.id = w.animal_id
     where w.deleted_at is null
       and w.weighed_at::date between coalesce(p_start, current_date - 365) and coalesce(p_end, current_date)
  ), g as (
    select animal_id, count(*)::int n,
           (array_agg(weight_kg order by weighed_at desc))[1] - (array_agg(weight_kg order by weighed_at))[1] as gain,
           max(weighed_at)::date - min(weighed_at)::date as days
      from w group by animal_id
  )
  select a.lot_id, coalesce(l.code, 'Sem lote'), fm.name, count(*)::int,
         round(avg(a.last_weight_kg), 1),
         round(avg(g.gain) filter (where g.days >= 1), 1),
         round(avg(g.gain / g.days) filter (where g.days >= 1), 3),
         (count(*) filter (where g.days >= 1))::int,
         coalesce(sum(g.n), 0)::int
    from a
    join public.farms fm on fm.id = a.farm_id
    left join public.lots l on l.id = a.lot_id
    left join g on g.animal_id = a.id
   group by a.lot_id, l.code, fm.name
   order by fm.name, 2
$$;
grant execute on function public.weighing_lot_indicators(uuid, date, date, uuid, uuid) to authenticated;
revoke execute on function public.weighing_lot_indicators(uuid, date, date, uuid, uuid) from anon, public;

-- Distribuição por faixa de peso (último peso dos animais ativos)
create or replace function public.weight_distribution(p_farm_id uuid default null, p_lot_id uuid default null, p_category_id uuid default null)
returns table (range_label text, range_order int, total int)
language sql stable security invoker set search_path = public as $$
  with r(lbl, ord, lo, hi) as (values ('até 200 kg', 1, 0, 200), ('200–300 kg', 2, 200, 300), ('300–400 kg', 3, 300, 400),
                                     ('400–500 kg', 4, 400, 500), ('500–600 kg', 5, 500, 600), ('acima de 600 kg', 6, 600, 100000))
  select r.lbl, r.ord, count(a.id)::int
    from r left join public.animals a
      on a.deleted_at is null and a.status = 'ativo' and a.last_weight_kg >= r.lo and a.last_weight_kg < r.hi
     and (p_farm_id is null or a.farm_id = p_farm_id)
     and (p_lot_id is null or a.lot_id = p_lot_id)
     and (p_category_id is null or a.category_id = p_category_id)
   group by r.lbl, r.ord order by r.ord
$$;
grant execute on function public.weight_distribution(uuid, uuid, uuid) to authenticated;
revoke execute on function public.weight_distribution(uuid, uuid, uuid) from anon, public;
