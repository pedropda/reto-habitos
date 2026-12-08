-- Racha 0.5: cambios de base de datos (7-dic-2026)
-- Son las mismas instrucciones de schema.sql que cambian entre la 0.4 y la 0.5.
-- Se puede correr varias veces. No borra nada.
--
-- Qué cambia:
-- 1) Solo se registra el día de hoy.
--   * registrar() ya no acepta «ayer» (responde 'solo_hoy').
--   * racha() cuenta desde el día en que se guardó el plan, no desde un día antes.
--   * mi_estado() ya no manda «ayer» ni «plan_desde», y en «mi semana» el día
--     anterior al plan sale como 'antes'.
--   Los registros que ya existían con fecha anterior al plan no se borran: dejan
--   de contar para la racha.
-- 2) La liga se asigna sola al guardar el plan (asignar_liga): 4 personas por
--   liga, por orden de llegada; las ligas nuevas nacen con la tabla encendida.
--   Al final, quien ya tenía plan y seguía sin liga entra a una.
--
-- Orden: primero se publica la página 0.5 y después se corre este archivo. Al
-- revés, la pestaña «Ayer» de la página 0.4 respondería «No se guardó».

create or replace function public.racha(p_participante uuid)
returns int
language plpgsql stable
set search_path = ''
as $$
declare
  v_hoy     date := public.hoy_cdmx();
  v_inicio  date;
  v_dias    date[];
  v_d       date;
  v_racha   int := 0;
  v_comodin date;   -- lunes de la última semana en la que ya se usó el comodín
  v_sem     date;
begin
  select (plan_en at time zone 'America/Mexico_City')::date into v_inicio
  from public.participantes where id = p_participante;
  if v_inicio is null then
    return 0;
  end if;

  select coalesce(array_agg(distinct fecha), '{}') into v_dias
  from public.registros where participante_id = p_participante and cumplio;

  v_d := v_hoy;
  if not (v_d = any (v_dias)) then
    v_d := v_d - 1;   -- hoy sigue abierto: todavía no cuenta como falla
  end if;

  -- Versión 0.5: la racha cuenta desde el día en que se guardó el plan. Ningún
  -- día anterior suma, aunque tenga registro.
  while v_d >= v_inicio loop
    if v_d = any (v_dias) then
      v_racha := v_racha + 1;
    else
      v_sem := date_trunc('week', v_d::timestamp)::date;
      if v_comodin is not distinct from v_sem then
        exit;
      end if;
      v_comodin := v_sem;
    end if;
    v_d := v_d - 1;
  end loop;

  return v_racha;
end;
$$;

create or replace function public.asignar_liga(p_participante uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_cohorte text;
  v_liga    bigint;
begin
  select cohorte into v_cohorte from public.participantes
  where id = p_participante and plan_en is not null and liga_id is null;
  if not found then
    return;
  end if;

  -- Una asignación a la vez por cohorte: dos altas simultáneas no llenan de más
  perform 1 from public.cohortes where codigo = v_cohorte for update;

  select l.id into v_liga
  from public.ligas l
  where l.cohorte = v_cohorte
    and (select count(*) from public.participantes p where p.liga_id = l.id) < 4
  order by l.id
  limit 1;

  if v_liga is null then
    insert into public.ligas (cohorte, nombre, tabla_encendida)
    values (v_cohorte,
            'Liga ' || (select count(*) + 1 from public.ligas where cohorte = v_cohorte),
            true)
    returning id into v_liga;
  end if;

  update public.participantes set liga_id = v_liga where id = p_participante;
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
  select * into v_p from public.participantes where id = v_uid;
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

create or replace function public.registrar(
  p_accion  text,
  p_cumplio boolean,
  p_ayer    boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_p     public.participantes;
begin
  if p_ayer then
    raise exception 'solo_hoy';
  end if;
  select * into v_p from public.participantes where id = v_uid;
  if not found or v_p.plan_en is null then
    raise exception 'sin_plan';
  end if;
  if p_cumplio is null or p_accion is null
     or p_accion not in (v_p.accion_a, coalesce(v_p.accion_b, v_p.accion_a)) then
    raise exception 'accion_invalida';
  end if;

  insert into public.registros (participante_id, fecha, accion_id, cumplio)
  values (v_uid, public.hoy_cdmx(), p_accion, p_cumplio)
  on conflict (participante_id, fecha, accion_id)
  do update set cumplio = excluded.cumplio, actualizado_en = now();
end;
$$;

create or replace function public.mi_estado()
returns jsonb
language plpgsql stable
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_p     public.participantes;
  v_hoy   date := public.hoy_cdmx();
  v_lunes date := date_trunc('week', public.hoy_cdmx()::timestamp)::date;
  v_cum   int;
begin
  select * into v_p from public.participantes where id = v_uid;
  if not found then
    return jsonb_build_object('alta', false);
  end if;

  v_cum := public.dias_cumplidos(v_uid, v_lunes);

  return jsonb_build_object(
    'alta', true,
    'alias', v_p.alias,
    'tiene_plan', v_p.plan_en is not null,
    'aparece_en_tabla', v_p.aparece_en_tabla,
    'franja', v_p.franja,
    'dias_comprometidos', v_p.dias_comprometidos,
    'accion_con_hueco', v_p.accion_con_hueco,
    'acciones', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'minutos', c.minutos,
                                          'emoji', c.emoji, 'categoria', c.categoria,
                                          'momento', c.momento)
                       order by (c.id = v_p.accion_con_hueco) desc, c.orden)
      from public.catalogo c
      where c.id in (v_p.accion_a, v_p.accion_b)
    ), '[]'::jsonb),
    'hoy', v_hoy,
    'lunes', v_lunes,
    'registros', coalesce((
      select jsonb_agg(jsonb_build_object('fecha', r.fecha, 'accion', r.accion_id, 'cumplio', r.cumplio))
      from public.registros r
      where r.participante_id = v_uid and r.fecha = v_hoy
    ), '[]'::jsonb),
    'dias_cumplidos_semana', v_cum,
    'pct_semana', public.pct_meta(v_cum, v_p.dias_comprometidos),
    -- Historia 8: mi semana (lunes a domingo) y mi racha
    'racha', public.racha(v_uid),
    'semana', (
      select jsonb_agg(jsonb_build_object(
        'fecha', d.dia,
        'estado', case
          when d.dia > v_hoy then 'futuro'
          when exists (select 1 from public.registros r
                       where r.participante_id = v_uid and r.fecha = d.dia and r.cumplio) then 'si'
          when d.dia = v_hoy and not exists (select 1 from public.registros r
                       where r.participante_id = v_uid and r.fecha = d.dia) then 'pendiente'
          when v_p.plan_en is null
               or d.dia < (v_p.plan_en at time zone 'America/Mexico_City')::date then 'antes'
          else 'no'
        end) order by d.dia)
      from (select (v_lunes + n) as dia from generate_series(0, 6) n) d
    )
  );
end;
$$;

revoke execute on function public.asignar_liga(uuid) from public, anon, authenticated;

do $$
declare
  r record;
begin
  for r in select id from public.participantes
           where plan_en is not null and liga_id is null order by plan_en loop
    perform public.asignar_liga(r.id);
  end loop;
end;
$$;
