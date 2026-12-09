-- =============================================================================
-- AgroGestão 360 — Migration 0400: Dados de referência (perfis/permissões),
-- Row Level Security e grants
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Perfis
-- -----------------------------------------------------------------------------
insert into public.roles (code, name, description, scope, sort_order) values
  ('platform_admin', 'Administrador da plataforma', 'Opera o SaaS: cadastra empresas. Não acessa dados de rebanho das empresas.', 'platform', 1),
  ('owner',          'Proprietário',                'Acesso total a todas as fazendas da sua empresa.', 'tenant', 2),
  ('farm_admin',     'Administrador da fazenda',    'Administra as fazendas vinculadas, incluindo usuários.', 'farm', 3),
  ('manager',        'Gerente',                     'Gerencia operações: pecuária, pesagens, sanidade e confinamento.', 'farm', 4),
  ('veterinarian',   'Veterinário',                 'Registra sanidade e pesagens; consulta o rebanho.', 'farm', 5),
  ('field_operator', 'Operador de campo',           'Cadastra animais, lotes, movimentações, pesagens e trato.', 'farm', 6),
  ('viewer',         'Usuário de consulta',         'Somente consulta.', 'farm', 7);

-- -----------------------------------------------------------------------------
-- Permissões
-- -----------------------------------------------------------------------------
insert into public.permissions (code, module, description) values
  ('dashboard.view',          'Dashboard',     'Visualizar dashboards e indicadores'),
  ('farms.manage',            'Fazendas',      'Editar, ativar e inativar fazendas'),
  ('animals.view',            'Pecuária',      'Consultar animais, lotes e históricos'),
  ('animals.write',           'Pecuária',      'Cadastrar e editar animais'),
  ('lots.write',              'Pecuária',      'Cadastrar e editar lotes'),
  ('movements.write',         'Pecuária',      'Movimentar animais entre lotes'),
  ('weighings.write',         'Pesagens',      'Registrar pesagens (manual e equipamento)'),
  ('weighings.delete',        'Pesagens',      'Excluir (logicamente) pesagens incorretas'),
  ('health.write',            'Sanidade',      'Registrar vacinações e vermifugações'),
  ('health_products.manage',  'Sanidade',      'Cadastrar vacinas e vermífugos'),
  ('feedlot.manage',          'Confinamento',  'Cadastrar currais, lotes de confinamento e dietas; encerrar lotes'),
  ('feedlot.entry',           'Confinamento',  'Inserir e retirar animais do confinamento'),
  ('feeding.write',           'Confinamento',  'Registrar trato diário'),
  ('equipment.manage',        'Integrações',   'Cadastrar equipamentos (balanças/leitores)'),
  ('users.manage',            'Administração', 'Gerenciar usuários e vínculos com fazendas'),
  ('settings.manage',         'Administração', 'Alterar configurações da empresa'),
  ('audit.view',              'Administração', 'Consultar logs de auditoria');

-- Matriz inicial de permissões (premissa documentada em ASSUMPTIONS.md)
insert into public.role_permissions (role_code, permission_code)
select 'owner', code from public.permissions;

insert into public.role_permissions (role_code, permission_code)
select 'farm_admin', code from public.permissions where code not in ('settings.manage');

insert into public.role_permissions (role_code, permission_code)
select 'manager', unnest(array['dashboard.view','animals.view','animals.write','lots.write','movements.write',
  'weighings.write','weighings.delete','health.write','health_products.manage','feedlot.manage','feedlot.entry',
  'feeding.write','equipment.manage','audit.view']);

insert into public.role_permissions (role_code, permission_code)
select 'veterinarian', unnest(array['dashboard.view','animals.view','weighings.write','health.write','health_products.manage']);

insert into public.role_permissions (role_code, permission_code)
select 'field_operator', unnest(array['dashboard.view','animals.view','animals.write','lots.write','movements.write',
  'weighings.write','feedlot.entry','feeding.write']);

insert into public.role_permissions (role_code, permission_code)
select 'viewer', unnest(array['dashboard.view','animals.view']);

-- Categorias padrão do sistema (tenant_id nulo)
insert into public.animal_categories (code, name, sex, sort_order) values
  ('BEZ_M', 'Bezerro',        'M', 1),
  ('BEZ_F', 'Bezerra',        'F', 2),
  ('GAR',   'Garrote',        'M', 3),
  ('NOV',   'Novilha',        'F', 4),
  ('BOI',   'Boi',            'M', 5),
  ('VACA',  'Vaca',           'F', 6),
  ('TOURO', 'Touro',          'M', 7),
  ('BOI_G', 'Boi gordo',      'M', 8);

-- -----------------------------------------------------------------------------
-- Ajuste: escrita exige fazenda ativa (exceto gestão da própria fazenda/usuários)
-- -----------------------------------------------------------------------------
create or replace function public.has_permission(p_permission text, p_farm_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.role_permissions rp
     where rp.role_code = public.farm_role(p_farm_id)
       and rp.permission_code = p_permission
  )
  and (p_permission in ('farms.manage', 'users.manage', 'dashboard.view', 'animals.view', 'audit.view')
       or exists (select 1 from public.farms where id = p_farm_id and active and deleted_at is null))
$$;

-- Fazenda nova herda o tenant do usuário quando não informado
create or replace function public.tg_farms_default_tenant()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tenant_id is null then new.tenant_id := public.current_profile_tenant(); end if;
  new.code := upper(trim(new.code));
  return new;
end $$;
create trigger trg_farms_default_tenant before insert on public.farms
  for each row execute function public.tg_farms_default_tenant();

-- Tabelas de escopo empresa herdam o tenant do usuário
create or replace function public.tg_default_tenant()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tenant_id is null then new.tenant_id := public.current_profile_tenant(); end if;
  if tg_op = 'UPDATE' and new.tenant_id is distinct from old.tenant_id then
    raise exception 'Não é permitido alterar a empresa do registro.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_default_tenant before insert or update on public.health_products
  for each row execute function public.tg_default_tenant();
create trigger trg_default_tenant before insert or update on public.diets
  for each row execute function public.tg_default_tenant();
create trigger trg_default_tenant before insert or update on public.animal_categories
  for each row execute function public.tg_default_tenant();

-- Vínculo usuário x fazenda: usuário deve ser da mesma empresa
create or replace function public.tg_user_farms_validate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = new.user_id and tenant_id = new.tenant_id) then
    raise exception 'O usuário não pertence à empresa da fazenda.' using errcode = '42501';
  end if;
  if new.role_code in ('owner', 'platform_admin') then
    raise exception 'Perfil inválido para vínculo com fazenda.' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger trg_user_farms_validate before insert or update on public.user_farms
  for each row execute function public.tg_user_farms_validate();

-- Guarda extra: perfil de proprietário só pode ser alterado por proprietário
create or replace function public.tg_profiles_owner_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_platform_admin() or new.id = auth.uid() then return new; end if;
  if old.tenant_role = 'owner' and not public.is_tenant_owner() then
    raise exception 'Somente o proprietário pode alterar outro proprietário.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_profiles_owner_guard before update on public.profiles
  for each row execute function public.tg_profiles_owner_guard();

-- =============================================================================
-- Row Level Security
-- =============================================================================
do $$
declare t text;
begin
  foreach t in array array['roles','permissions','role_permissions','tenants','profiles','farms','user_farms',
    'tenant_settings','audit_logs','sync_devices','sync_operations','animal_categories','lots','animals',
    'animal_movements','equipment','weighings','health_products','vaccinations','dewormings','pens','diets',
    'feedlot_lots','feedlot_animals','feedings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Referência: leitura para autenticados
create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

-- Empresas
create policy tenants_select on public.tenants for select to authenticated
  using (id = public.current_profile_tenant() or public.is_platform_admin());
create policy tenants_insert on public.tenants for insert to authenticated
  with check (public.is_platform_admin());
create policy tenants_update on public.tenants for update to authenticated
  using ((id = public.current_profile_tenant() and public.is_tenant_owner()) or public.is_platform_admin())
  with check ((id = public.current_profile_tenant() and public.is_tenant_owner()) or public.is_platform_admin());

-- Usuários
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or tenant_id = public.current_profile_tenant() or public.is_platform_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()
         or (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('users.manage'))
         or public.is_platform_admin())
  with check (id = auth.uid()
         or (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('users.manage'))
         or public.is_platform_admin());

-- Fazendas
create policy farms_select on public.farms for select to authenticated
  using (public.has_farm_access(id) or (public.is_platform_admin()));
create policy farms_insert on public.farms for insert to authenticated
  with check ((public.is_tenant_owner() and tenant_id = public.current_profile_tenant()) or public.is_platform_admin());
create policy farms_update on public.farms for update to authenticated
  using (public.has_permission('farms.manage', id) or public.is_platform_admin())
  with check ((public.has_permission('farms.manage', id) and tenant_id = public.current_profile_tenant()) or public.is_platform_admin());

-- Vínculos
create policy user_farms_select on public.user_farms for select to authenticated
  using (user_id = auth.uid() or public.has_farm_access(farm_id));
create policy user_farms_insert on public.user_farms for insert to authenticated
  with check (public.has_permission('users.manage', farm_id));
create policy user_farms_update on public.user_farms for update to authenticated
  using (public.has_permission('users.manage', farm_id))
  with check (public.has_permission('users.manage', farm_id));
create policy user_farms_delete on public.user_farms for delete to authenticated
  using (public.has_permission('users.manage', farm_id));

-- Configurações
create policy tenant_settings_select on public.tenant_settings for select to authenticated
  using (tenant_id = public.current_profile_tenant());
create policy tenant_settings_update on public.tenant_settings for update to authenticated
  using (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('settings.manage'))
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('settings.manage'));

-- Auditoria (somente leitura; inserção apenas por triggers SECURITY DEFINER)
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (tenant_id = public.current_profile_tenant()
         and ((farm_id is not null and public.has_farm_access(farm_id))
              or (farm_id is null and public.has_tenant_permission('audit.view'))));

-- Sincronização
create policy sync_devices_all on public.sync_devices for all to authenticated
  using (tenant_id = public.current_profile_tenant() and user_id = auth.uid())
  with check (tenant_id = public.current_profile_tenant() and user_id = auth.uid());
create policy sync_operations_all on public.sync_operations for all to authenticated
  using (tenant_id = public.current_profile_tenant())
  with check (tenant_id = public.current_profile_tenant());

-- Cadastros de escopo empresa
create policy animal_categories_select on public.animal_categories for select to authenticated
  using (tenant_id is null or tenant_id = public.current_profile_tenant());
create policy animal_categories_write on public.animal_categories for insert to authenticated
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('settings.manage'));
create policy animal_categories_update on public.animal_categories for update to authenticated
  using (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('settings.manage'))
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('settings.manage'));

create policy health_products_select on public.health_products for select to authenticated
  using (tenant_id = public.current_profile_tenant());
create policy health_products_insert on public.health_products for insert to authenticated
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('health_products.manage'));
create policy health_products_update on public.health_products for update to authenticated
  using (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('health_products.manage'))
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('health_products.manage'));

create policy diets_select on public.diets for select to authenticated
  using (tenant_id = public.current_profile_tenant());
create policy diets_insert on public.diets for insert to authenticated
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('feedlot.manage'));
create policy diets_update on public.diets for update to authenticated
  using (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('feedlot.manage'))
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('feedlot.manage'));

-- Tabelas de escopo fazenda: leitura = acesso à fazenda; escrita = permissão na fazenda.
-- Não há política de DELETE: exclusão é sempre lógica (deleted_at).
do $$
declare r record;
begin
  for r in select * from (values
    ('lots', 'lots.write'),
    ('animals', 'animals.write'),
    ('animal_movements', 'movements.write'),
    ('equipment', 'equipment.manage'),
    ('weighings', 'weighings.write'),
    ('vaccinations', 'health.write'),
    ('dewormings', 'health.write'),
    ('pens', 'feedlot.manage'),
    ('feedlot_lots', 'feedlot.manage'),
    ('feedlot_animals', 'feedlot.entry'),
    ('feedings', 'feeding.write')
  ) as v(tbl, perm)
  loop
    execute format('create policy %I on public.%I for select to authenticated using (public.has_farm_access(farm_id))',
                   r.tbl || '_select', r.tbl);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.has_permission(%L, farm_id))',
                   r.tbl || '_insert', r.tbl, r.perm);
    execute format('create policy %I on public.%I for update to authenticated using (public.has_permission(%L, farm_id)) with check (public.has_permission(%L, farm_id))',
                   r.tbl || '_update', r.tbl, r.perm, r.perm);
  end loop;
end $$;

-- Exclusão lógica de pesagens exige permissão específica
create or replace function public.tg_weighings_delete_perm()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and old.deleted_at is null and new.deleted_at is not null
     and not public.has_permission('weighings.delete', new.farm_id) then
    raise exception 'Sem permissão para excluir pesagens.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_weighings_delete_perm before update on public.weighings
  for each row execute function public.tg_weighings_delete_perm();

-- -----------------------------------------------------------------------------
-- Grants: anon não acessa nada; authenticated opera sob RLS
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_logs, public.roles, public.permissions, public.role_permissions from authenticated;
revoke execute on function public.apply_standard_triggers(regclass, boolean, boolean) from authenticated, public;
