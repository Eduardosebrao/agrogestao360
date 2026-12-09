-- Índices para sincronização incremental (US-024): o app mobile buscará
-- "o que mudou desde X" por empresa usando sync_updated_at.
do $$
declare t text;
begin
  foreach t in array array['farms','lots','animals','animal_movements','weighings','vaccinations','dewormings',
                           'pens','diets','feedlot_lots','feedlot_animals','feedings','health_products','animal_categories']
  loop
    execute format('create index if not exists %I on public.%I (tenant_id, sync_updated_at)', t || '_sync_idx', t);
  end loop;
end $$;
