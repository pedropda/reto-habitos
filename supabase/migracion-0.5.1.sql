-- Racha 0.5.1: ajustes de seguridad (9-dic-2026)
-- Son las mismas instrucciones de schema.sql que cambian entre la 0.5 y la 0.5.1.
-- Se puede correr varias veces. No borra nada y no cambia la página: se puede
-- correr en cualquier momento, con el reto en curso.
--
-- De dónde sale: el 9-dic alguien mostró en el grupo de la clase la llave
-- publicable de Supabase en la consola del navegador. Esa llave es pública a
-- propósito y no da acceso a datos de nadie. Una revisión de qué se puede hacer
-- con ella encontró estos huecos menores, que aquí se cierran:
--
-- 1) Permisos por defecto. Supabase abre a anon y authenticated cualquier tabla,
--    secuencia o función NUEVA de public. Ahora lo nuevo nace cerrado. También
--    se quita a la página el permiso sobre la secuencia de ligas, que no usaba.
-- 2) alta():
--    * bloquea la cohorte mientras da de alta, así varias altas al mismo tiempo
--      no pasan del cupo;
--    * revisa el cupo antes que el alias, así con la cohorte llena no se puede
--      averiguar qué alias están inscritos;
--    * el alias solo acepta letras latinas con los acentos del español y debe
--      tener al menos una letra o número (antes se podía copiar el alias de
--      otra persona con una letra cirílica que se ve igual, o usar «___»).
--      Los alias que ya existen no cambian.
-- 3) guardar_plan(): bloquea la fila, así dos llamadas al mismo tiempo no
--    sobrescriben el plan ni repiten el sorteo del hueco.
-- 4) rls_auto_enable() (de Supabase) deja de poder llamarse por la API.
--
-- create or replace conserva los permisos que ya tenían alta() y guardar_plan().

alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
revoke all on all sequences in schema public from anon, authenticated;

-- rls_auto_enable() es de Supabase («RLS automático en tablas nuevas», event
-- trigger ensure_rls). Nació abierta a cualquiera; nadie debe llamarla por la
-- API. Quitar el permiso no afecta al trigger (comprobado el 9-dic).
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;

create or replace function public.alta(
  p_codigo  text,
  p_alias   text,
  p_acepta  boolean,
  p_aparece boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  -- 0.5.1: se normaliza (NFC), así «ú» escrita con acento suelto es la misma «ú»
  v_alias   text := normalize(btrim(regexp_replace(coalesce(p_alias, ''), '\s+', ' ', 'g')), NFC);
  v_cohorte public.cohortes;
  v_total   int;
begin
  if v_uid is null then
    raise exception 'sin_sesion';
  end if;
  if exists (select 1 from public.participantes where id = v_uid) then
    raise exception 'ya_tiene_alta';
  end if;
  if p_acepta is not true then
    raise exception 'falta_consentimiento';
  end if;

  -- 0.5.1: «for update» bloquea la cohorte hasta que termine esta alta. Así dos
  -- altas al mismo tiempo no pasan del cupo: la segunda cuenta cuando la
  -- primera ya quedó guardada.
  select * into v_cohorte from public.cohortes
  where codigo = upper(btrim(coalesce(p_codigo, '')))
  for update;
  if not found or not v_cohorte.abierta then
    raise exception 'codigo_invalido';
  end if;

  -- 0.5.1: el cupo se revisa antes que el alias, para que con la cohorte llena
  -- nadie pueda averiguar qué alias ya están inscritos.
  select count(*) into v_total from public.participantes where cohorte = v_cohorte.codigo;
  if v_total >= v_cohorte.cupo then
    raise exception 'cohorte_llena';
  end if;

  -- 3 a 20 caracteres: letras, números, espacio, guion y guion bajo, con al
  -- menos una letra o número. 0.5.1: solo letras latinas con los acentos del
  -- español, para que nadie copie un alias con letras de otro alfabeto que se
  -- ven iguales (una «е» cirílica en lugar de una «e»).
  if v_alias !~ '^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ_ -]{3,20}$'
     or v_alias !~ '[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ]' then
    raise exception 'alias_invalido';
  end if;
  if exists (select 1 from public.participantes
             where cohorte = v_cohorte.codigo and lower(alias) = lower(v_alias)) then
    raise exception 'alias_ocupado';
  end if;

  insert into public.participantes (id, cohorte, alias, consentimiento_en, aparece_en_tabla)
  values (v_uid, v_cohorte.codigo, v_alias, now(), coalesce(p_aparece, false));
exception
  when unique_violation then
    raise exception 'alias_ocupado';
end;
$$;

create or replace function public.guardar_plan(
  p_acciones text[],
  p_franja   text,
  p_dias     int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_p   public.participantes;
  v_n   int := coalesce(array_length(p_acciones, 1), 0);
  v_a   text;
  v_b   text;
  v_a_libre boolean;
  v_b_libre boolean := false;
begin
  -- 0.5.1: «for update» bloquea la fila: si llegan dos guardar_plan al mismo
  -- tiempo, el segundo ve el plan del primero y responde 'plan_ya_guardado'
  -- en lugar de sobrescribirlo (y repetir el sorteo del hueco).
  select * into v_p from public.participantes where id = v_uid for update;
  if not found then
    raise exception 'sin_alta';
  end if;
  if v_p.plan_en is not null then
    raise exception 'plan_ya_guardado';
  end if;
  if v_n not in (1, 2) then
    raise exception 'acciones_invalidas';
  end if;

  v_a := p_acciones[1];
  v_b := case when v_n = 2 then p_acciones[2] end;
  if v_a = v_b then
    raise exception 'acciones_invalidas';
  end if;
  if (select count(*) from public.catalogo
      where activa and id in (v_a, coalesce(v_b, v_a))) <> v_n then
    raise exception 'acciones_invalidas';
  end if;
  if p_franja is null or p_franja not in ('antes_trabajo', 'comida', 'antes_clase', 'llegar_casa') then
    raise exception 'franja_invalida';
  end if;
  if p_dias is null or p_dias not between 1 and 7 then
    raise exception 'dias_invalidos';
  end if;

  -- «Libre» = la acción no trae su propio momento del día
  select momento is null into v_a_libre from public.catalogo where id = v_a;
  if v_b is not null then
    select momento is null into v_b_libre from public.catalogo where id = v_b;
  end if;

  update public.participantes set
    accion_a           = v_a,
    accion_b           = v_b,
    accion_con_hueco   = case
      when v_a_libre and v_b_libre then case when random() < 0.5 then v_a else v_b end
      when v_a_libre               then v_a
      when v_b_libre               then v_b
    end,
    hueco_sorteado     = (v_a_libre and v_b_libre),
    franja             = p_franja,
    dias_comprometidos = p_dias,
    plan_en            = now()
  where id = v_uid;

  perform public.asignar_liga(v_uid);
end;
$$;

-- Comprobación: las dos consultas deben devolver 0 renglones.
--   select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute');
--
--   select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--   where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
--     and p.proname not in ('alta', 'guardar_plan', 'cambiar_franja', 'registrar', 'mi_estado',
--                           'tabla_liga', 'cambiar_aparece', 'borrar_mis_datos');
