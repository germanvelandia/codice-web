-- =====================================================================================
--  180 · CRÓNICAS DE LOS OCHO REINOS (Mundo 2.0) — progreso en la nube y avance para el docente.
--  · El estudiante solo entra por dos funciones que validan su sesión (_puede_actuar_por, SQL 126).
--  · La tabla está cerrada: sin acceso directo para anon ni authenticated (RLS activo y sin políticas).
--  · Límites: máximo 200 KB por partida, un guardado cada 3 s por estudiante, estructura mínima validada.
--  · El docente ve un resumen por curso con una función que exige sesión de profesor.
--  Requiere el SQL 126. Seguro de repetir.
-- =====================================================================================

create table if not exists public.cronicas_partidas (
  estudiante_id bigint primary key references public.estudiantes(id) on delete cascade,
  datos         jsonb  not null,
  actualizado   timestamptz not null default now(),
  constraint cronicas_tam check (octet_length(datos::text) <= 200000)
);
alter table public.cronicas_partidas enable row level security;
revoke all on public.cronicas_partidas from anon, authenticated;   -- sin políticas: solo las funciones de abajo (security definer)

create or replace function public.cronicas_cargar(p_est bigint) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public._puede_actuar_por(p_est) then raise exception 'no_autorizado'; end if;
  select datos into r from cronicas_partidas where estudiante_id = p_est;
  return r;
end $$;

create or replace function public.cronicas_guardar(p_est bigint, p_datos jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare ult timestamptz;
begin
  if not public._puede_actuar_por(p_est) then raise exception 'no_autorizado'; end if;
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then raise exception 'datos_invalidos'; end if;
  if octet_length(p_datos::text) > 200000 then raise exception 'demasiado_grande'; end if;
  if jsonb_typeof(p_datos -> 'nivel') is distinct from 'number' or jsonb_typeof(p_datos -> 'criaturas') is distinct from 'array'
     or jsonb_array_length(p_datos -> 'criaturas') > 12 then raise exception 'datos_invalidos'; end if;
  if (p_datos ->> 'nivel')::numeric not between 1 and 200 then raise exception 'datos_invalidos'; end if;
  select actualizado into ult from cronicas_partidas where estudiante_id = p_est;
  if ult is not null and clock_timestamp() - ult < interval '3 seconds' then return false; end if;
  insert into cronicas_partidas (estudiante_id, datos, actualizado) values (p_est, p_datos, now())
  on conflict (estudiante_id) do update set datos = excluded.datos, actualizado = now();
  return true;
end $$;

-- Resumen por curso para el docente (solo lectura).
create or replace function public.cronicas_resumen_docente(p_grado text)
returns table (estudiante_id bigint, nombre text, nivel int, mision int, sello boolean, cog_ok int, cog_total int,
               actitudinal int, procedimental int, autoeval boolean, criaturas int, diario text, actualizado timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from profesores p where p.id = auth.uid()) then raise exception 'no_autorizado'; end if;
  return query
  select e.id, e.nombre::text,
         case when jsonb_typeof(c.datos -> 'nivel') = 'number' then (c.datos ->> 'nivel')::numeric::int else null end,
         case when jsonb_typeof(c.datos -> 'mision') = 'number' then (c.datos ->> 'mision')::numeric::int else null end,
         coalesce((c.datos -> 'sellos' ->> 'dignidad') = 'true', false),
         (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(c.datos -> 'evid') = 'array' then c.datos -> 'evid' else '[]'::jsonb end) x where x ->> 't' = 'cognitivo' and x ->> 'ok' = 'true'),
         (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(c.datos -> 'evid') = 'array' then c.datos -> 'evid' else '[]'::jsonb end) x where x ->> 't' = 'cognitivo'),
         (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(c.datos -> 'evid') = 'array' then c.datos -> 'evid' else '[]'::jsonb end) x where x ->> 't' = 'actitudinal'),
         (select count(*)::int from jsonb_array_elements(case when jsonb_typeof(c.datos -> 'evid') = 'array' then c.datos -> 'evid' else '[]'::jsonb end) x where x ->> 't' = 'procedimental'),
         (select count(*) > 0 from jsonb_array_elements(case when jsonb_typeof(c.datos -> 'evid') = 'array' then c.datos -> 'evid' else '[]'::jsonb end) x where x ->> 't' = 'autoevaluacion'),
         case when jsonb_typeof(c.datos -> 'criaturas') = 'array' then jsonb_array_length(c.datos -> 'criaturas') else 0 end,
         case when jsonb_typeof(c.datos -> 'diario') = 'string' then left(c.datos ->> 'diario', 3000) else null end,
         c.actualizado
    from estudiantes e left join cronicas_partidas c on c.estudiante_id = e.id
   where e.grado_id::text = p_grado and coalesce(e.activo, true)
   order by e.nombre;
end $$;

revoke execute on function public.cronicas_cargar(bigint)             from public;
revoke execute on function public.cronicas_guardar(bigint, jsonb)     from public;
revoke execute on function public.cronicas_resumen_docente(text)      from public, anon;
grant  execute on function public.cronicas_cargar(bigint)             to anon, authenticated;
grant  execute on function public.cronicas_guardar(bigint, jsonb)     to anon, authenticated;
grant  execute on function public.cronicas_resumen_docente(text)      to authenticated;
