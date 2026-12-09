// Prueba del schema.sql en un Postgres local (PGlite) con un auth simulado.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const schema = readFileSync(process.argv[2], 'utf8');
const migracion051 = readFileSync(join(dirname(process.argv[2]), 'migracion-0.5.1.sql'), 'utf8');
const db = new PGlite();
let ok = 0, mal = 0;
const check = (nombre, cond, extra = '') => {
  if (cond) { ok++; console.log('  ok  ', nombre); }
  else { mal++; console.log('  FALLA', nombre, extra); }
};
const falla = async (nombre, sql, esperado) => {
  try { await db.exec(sql); check(nombre, false, '(no falló)'); }
  catch (e) { check(nombre, e.message.includes(esperado), '→ ' + e.message); }
};

// --- Simulación mínima de Supabase ---
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- Como Supabase: todo lo nuevo de public nace abierto a anon y authenticated
  alter default privileges in schema public grant all on tables    to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);
await db.exec(schema);
await db.exec(schema); // se puede correr dos veces
check('el schema corre dos veces sin error', true);
await db.exec(migracion051);
await db.exec(migracion051);
check('v0.5.1: la migración corre dos veces sobre el schema sin error', true);

const U = n => `00000000-0000-0000-0000-00000000000${n}`;
for (let i = 1; i <= 5; i++) await db.exec(`insert into auth.users values ('${U(i)}')`);
const como = async n => db.exec(`reset role; set test.uid = '${n ? U(n) : ''}'; set role authenticated;`);
const admin = async () => db.exec(`reset role; set test.uid = '';`);
const rpc = async sql => (await db.query(`select ${sql} as r`)).rows[0].r;

// --- Historia 1: alta ---
await como(1);
check('mi_estado sin alta', (await rpc('public.mi_estado()')).alta === false);
await falla('alta sin consentimiento', `select public.alta('PRUEBA','Lobo', false, false)`, 'falta_consentimiento');
await falla('alta con código malo', `select public.alta('NOEXISTE','Lobo', true, false)`, 'codigo_invalido');
await falla('alias muy corto', `select public.alta('PRUEBA','ab', true, false)`, 'alias_invalido');
await falla('alias con símbolos', `select public.alta('PRUEBA','a@b.com', true, false)`, 'alias_invalido');
await db.exec(`select public.alta('prueba','  Lobo  Gris ', true, true)`);
let e = await rpc('public.mi_estado()');
check('alta guarda alias limpio', e.alta && e.alias === 'Lobo Gris' && e.tiene_plan === false, JSON.stringify(e));
await falla('no hay doble alta', `select public.alta('PRUEBA','Otro', true, false)`, 'ya_tiene_alta');
await como(2);
await falla('alias ocupado (sin importar mayúsculas)', `select public.alta('PRUEBA','lobo gris', true, false)`, 'alias_ocupado');
await db.exec(`select public.alta('PRUEBA','Ñandú_7', true, false)`);
check('alias con ñ y acento', (await rpc('public.mi_estado()')).alias === 'Ñandú_7');
// v0.5.1: solo letras latinas (con acentos del español) y al menos una letra o número
await como(3);
await falla('v0.5.1: alias con una «е» cirílica que se ve igual a la «e»', `select public.alta('PRUEBA','Pеdro', true, false)`, 'alias_invalido');
await falla('v0.5.1: alias solo con guiones bajos', `select public.alta('PRUEBA','___', true, false)`, 'alias_invalido');
await falla('v0.5.1: alias solo con guion y espacio', `select public.alta('PRUEBA','- -', true, false)`, 'alias_invalido');
await falla('v0.5.1: «Ñandú_7» escrito con acentos sueltos cuenta como el mismo alias',
  `select public.alta('PRUEBA','Ñandú_7', true, false)`, 'alias_ocupado');
await admin();
const c = (await db.query(`select consentimiento_en, aparece_en_tabla from public.participantes where id='${U(1)}'`)).rows[0];
check('se guarda fecha y hora del consentimiento', c.consentimiento_en instanceof Date && c.aparece_en_tabla === true);

// --- Sin sesión / anónimo sin entrar ---
await db.exec(`reset role; set test.uid=''; set role anon;`);
await falla('anon no puede llamar funciones', `select public.mi_estado()`, 'permission denied');
await falla('anon no lee participantes', `select * from public.participantes`, 'permission denied');

// v0.5.1: lo que se agregue después a public nace cerrado, aunque Supabase lo abra por defecto
await admin();
await db.exec(`create function public.funcion_nueva() returns int language sql as 'select 1';
  create table public.tabla_nueva (x int generated always as identity);`);
const priv = (await db.query(`select
  has_function_privilege('anon', 'public.funcion_nueva()', 'execute') as funcion_anon,
  has_function_privilege('authenticated', 'public.funcion_nueva()', 'execute') as funcion_auth,
  has_table_privilege('anon', 'public.tabla_nueva', 'select,insert,update,delete') as tabla_anon,
  has_table_privilege('authenticated', 'public.tabla_nueva', 'select,insert,update,delete') as tabla_auth,
  has_sequence_privilege('authenticated', 'public.tabla_nueva_x_seq', 'usage,select,update') as secuencia_nueva,
  has_sequence_privilege('authenticated', 'public.ligas_id_seq', 'usage,select,update') as secuencia_ligas`)).rows[0];
check('v0.5.1: una función, tabla o secuencia nueva en public no queda abierta a la página',
  Object.values(priv).every(v => v === false), JSON.stringify(priv));
await db.exec(`drop function public.funcion_nueva(); drop table public.tabla_nueva;`);
const abiertas = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute') order by 1`)).rows.map(r => r.proname);
check('v0.5.1: la página solo puede llamar las 8 funciones que usa',
  JSON.stringify(abiertas) === JSON.stringify(['alta', 'borrar_mis_datos', 'cambiar_aparece', 'cambiar_franja',
    'guardar_plan', 'mi_estado', 'registrar', 'tabla_liga']), JSON.stringify(abiertas));

// --- Historias 2 y 3: plan ---
await como(1);
await falla('registrar sin plan', `select public.registrar('caminar', true)`, 'sin_plan');
await falla('3 acciones', `select public.guardar_plan(array['caminar','agua','estirar'],'comida',4)`, 'acciones_invalidas');
await falla('acción repetida', `select public.guardar_plan(array['caminar','caminar'],'comida',4)`, 'acciones_invalidas');
await falla('acción fuera del catálogo', `select public.guardar_plan(array['caminar','dormir12h'],'comida',4)`, 'acciones_invalidas');
await falla('franja inválida', `select public.guardar_plan(array['caminar','agua'],'madrugada',4)`, 'franja_invalida');
await falla('días inválidos', `select public.guardar_plan(array['caminar','agua'],'comida',8)`, 'dias_invalidos');
await db.exec(`select public.guardar_plan(array['caminar','agua'],'comida',4)`);
e = await rpc('public.mi_estado()');
check('plan con 2 acciones y sorteo', e.tiene_plan && e.acciones.length === 2 && ['caminar', 'agua'].includes(e.accion_con_hueco)
  && e.acciones[0].id === e.accion_con_hueco && e.dias_comprometidos === 4, JSON.stringify(e));
await falla('el plan no se guarda dos veces', `select public.guardar_plan(array['estirar'],'comida',4)`, 'plan_ya_guardado');
await db.exec(`select public.cambiar_franja('llegar_casa')`);
check('mover la franja', (await rpc('public.mi_estado()')).franja === 'llegar_casa');
await como(2);
await db.exec(`select public.guardar_plan(array['estirar'],'antes_clase',2)`);
e = await rpc('public.mi_estado()');
check('plan con 1 acción: esa lleva hueco', e.acciones.length === 1 && e.accion_con_hueco === 'estirar');

// --- Historia 4: registro ---
await como(1);
await falla('acción que no es mía', `select public.registrar('estirar', true)`, 'accion_invalida');
await db.exec(`select public.registrar('caminar', true); select public.registrar('agua', false);`);
await falla('v0.5: ya no se registra ayer', `select public.registrar('agua', true, true)`, 'solo_hoy');
await db.exec(`select public.registrar('agua', false, false);`); // páginas abiertas con la 0.4: hoy sigue entrando
await db.exec(`select public.registrar('caminar', false);`);   // corrige hoy
e = await rpc('public.mi_estado()');
check('v0.5: solo hay registros de hoy, con corrección', e.registros.length === 2
  && e.registros.every(r => r.fecha === e.hoy && r.cumplio === false) && !('ayer' in e), JSON.stringify(e.registros));
const cdmx = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
check('"hoy" es la fecha de la Ciudad de México', e.hoy === cdmx, `${e.hoy} vs ${cdmx}`);
check('lunes es lunes', new Date(e.lunes + 'T12:00:00Z').getUTCDay() === 1, e.lunes);

// --- RLS: cada quien solo lee lo suyo y nadie escribe directo ---
let filas = (await db.query(`select participante_id from public.registros`)).rows;
check('solo veo mis registros', filas.length === 2 && filas.every(f => f.participante_id === U(1)));
filas = (await db.query(`select alias from public.participantes`)).rows;
check('solo veo mi fila de participante', filas.length === 1 && filas[0].alias === 'Lobo Gris');
await falla('no puedo insertar registros directo', `insert into public.registros values ('${U(1)}','2026-01-01','caminar',true)`, 'permission denied');
await falla('no puedo cambiar mi liga', `update public.participantes set liga_id = 1`, 'permission denied');
await falla('no puedo leer cohortes', `select * from public.cohortes`, 'permission denied');
await falla('no puedo leer ligas', `select * from public.ligas`, 'permission denied');
check('sí leo el catálogo (10 acciones)', (await db.query(`select * from public.catalogo`)).rows.length === 10);

// --- Historias 5 y 6: tabla e interruptor ---
// v0.5: al guardar el plan cada quien entra solo a la liga de su cohorte. La
// «Liga de prueba» la creó el equipo, así que su tabla sigue apagada.
check('v0.5: al guardar el plan ya tiene liga', (await rpc('public.tabla_liga()')).estado === 'apagada');
await falla('v0.5: la página no puede llamar asignar_liga()', `select public.asignar_liga('${U(1)}')`, 'permission denied');
await admin();
const enLiga = (await db.query(`select count(distinct liga_id)::int ligas, count(*) filter (where liga_id is null)::int sin from public.participantes where plan_en is not null`)).rows[0];
check('v0.5: los dos primeros quedan en la misma liga', enLiga.ligas === 1 && enLiga.sin === 0, JSON.stringify(enLiga));
await db.exec(`update public.participantes set liga_id = (select id from public.ligas limit 1)`);
await como(1);
check('tabla apagada por defecto', (await rpc('public.tabla_liga()')).estado === 'apagada');
await admin();
await db.exec(`update public.ligas set tabla_encendida = true`);
// datos fijos para el %: 3 días cumplidos de 4 esta semana para el usuario 1
await db.exec(`
  delete from public.registros;
  insert into public.registros (participante_id, fecha, accion_id, cumplio)
  select '${U(1)}', date_trunc('week', public.hoy_cdmx()::timestamp)::date + d, a, d < 3
  from generate_series(0, 3) d, unnest(array['caminar','agua']) a;
  insert into public.registros values ('${U(1)}', date_trunc('week', public.hoy_cdmx()::timestamp)::date - 1, 'caminar', true);
  insert into public.registros values ('${U(2)}', date_trunc('week', public.hoy_cdmx()::timestamp)::date, 'estirar', true);
`);
await como(1);
let t = await rpc('public.tabla_liga()');
check('tabla encendida: solo quien aceptó aparecer, con % propio', t.estado === 'encendida' && t.filas.length === 1
  && t.filas[0].alias === 'Lobo Gris' && t.filas[0].pct === 75 && t.filas[0].soy_yo, JSON.stringify(t));
check('la tabla no dice qué acción es', !JSON.stringify(t).match(/caminar|agua|estirar/));
e = await rpc('public.mi_estado()');
check('mi semana: 3 de 4 = 75 % (la semana pasada no cuenta)', e.dias_cumplidos_semana === 3 && e.pct_semana === 75);
await como(2);
t = await rpc('public.tabla_liga()');
check('quien no aparece ve la tabla pero no sale en ella', t.filas.length === 1 && !t.yo_aparezco && !t.filas[0].soy_yo);
await admin();
await db.exec(`update public.participantes set aparece_en_tabla = true where id='${U(2)}';
  insert into public.registros values ('${U(2)}', date_trunc('week', public.hoy_cdmx()::timestamp)::date + 1, 'estirar', true);
  insert into public.registros values ('${U(2)}', date_trunc('week', public.hoy_cdmx()::timestamp)::date + 2, 'estirar', true);`);
await como(2);
t = await rpc('public.tabla_liga()');
check('tope de 100 % y orden por % de la meta propia', t.filas[0].alias === 'Ñandú_7' && t.filas[0].pct === 100 && t.filas[1].pct === 75, JSON.stringify(t.filas));

// ================= Iteración 2 (historias 7 a 11) =================
await admin();
const lunesISO = (await db.query(`select date_trunc('week', public.hoy_cdmx()::timestamp)::date::text l, extract(isodow from public.hoy_cdmx())::int d`)).rows[0];
const dow = lunesISO.d; // 1 = lunes ... 7 = domingo
await admin();
await db.exec(`update public.participantes set plan_en = now() - interval '30 days'; delete from public.registros;`);
const pon = async (n, offs) => { for (const o of offs) await db.exec(`insert into public.registros values ('${U(n)}', public.hoy_cdmx() - ${o}, '${n === 1 ? 'caminar' : 'estirar'}', true)`); };

// Historia 8: racha con comodín
await pon(1, [0, 1, 3]);
await como(1);
e = await rpc('public.mi_estado()');
check('racha: hoy, ayer y antier fallado con comodín = 3', e.racha === 3, 'racha ' + e.racha);
await admin(); await db.exec(`delete from public.registros`); await pon(1, [1, 2]);
await como(1);
check('racha: hoy sin registrar todavía no rompe la racha', (await rpc('public.mi_estado()')).racha === 2);
await admin(); await db.exec(`delete from public.registros`); await pon(1, [0, 3]);
await como(1);
// hoy-1 y hoy-2 fallados: si caen en la misma semana solo hay un comodín
const mismaSemana = dow !== 2; // martes: hoy-1 es lunes y hoy-2 es domingo de la semana pasada
e = await rpc('public.mi_estado()');
check('racha: dos fallas en la misma semana la rompen (un comodín por semana)', e.racha === (mismaSemana ? 1 : 2), `racha ${e.racha}, dow ${dow}`);
await admin(); await db.exec(`delete from public.registros`);
await como(1);
check('racha sin registros = 0', (await rpc('public.mi_estado()')).racha === 0);
// v0.5: la racha y la semana cuentan desde el día en que se guardó el plan
await admin(); await db.exec(`update public.participantes set plan_en = now() where id = '${U(1)}'`); await pon(1, [0, 1]);
await como(1);
e = await rpc('public.mi_estado()');
check('v0.5: un registro anterior al plan no suma a la racha', e.racha === 1, 'racha ' + e.racha);
await admin(); await db.exec(`delete from public.registros`);
await como(1);
e = await rpc('public.mi_estado()');
check('v0.5: mi semana marca "antes" los días anteriores al plan, también el de ayer',
  e.semana.slice(0, dow - 1).every(x => x.estado === 'antes'), JSON.stringify(e.semana));
await admin(); await db.exec(`update public.participantes set plan_en = now() - interval '30 days' where id = '${U(1)}'`);
await como(1);
await falla('la página no puede llamar racha() de otra persona', `select public.racha('${U(2)}')`, 'permission denied');

// Historia 8: mi semana
await admin(); await pon(1, [0]);
await como(1);
e = await rpc('public.mi_estado()');
check('mi semana trae 7 días, de lunes a domingo', e.semana.length === 7 && e.semana[0].fecha === lunesISO.l, JSON.stringify(e.semana));
check('mi semana: hoy en "si" y los días que faltan en "futuro"', e.semana[dow - 1].estado === 'si' && e.semana.slice(dow).every(x => x.estado === 'futuro'));
check('mi semana: días pasados sin registro en "no"', e.semana.slice(0, dow - 1).every(x => x.estado === 'no'));
await admin(); await db.exec(`delete from public.registros`);
await como(1);
check('mi semana: hoy sin registrar en "pendiente"', (await rpc('public.mi_estado()')).semana[dow - 1].estado === 'pendiente');

// Historia 7: cambiar la decisión de aparecer
await admin(); await pon(1, [0]); await pon(2, [0]);
await como(1);
await db.exec(`select public.cambiar_aparece(false)`);
t = await rpc('public.tabla_liga()');
check('historia 7: al ocultarme dejo de salir en la tabla', !t.yo_aparezco && t.filas.every(f => !f.soy_yo) && t.filas.length === 1);
await db.exec(`select public.cambiar_aparece(true)`);
t = await rpc('public.tabla_liga()');
check('historia 7: al volver a aceptar, aparezco de nuevo', t.yo_aparezco && t.filas.length === 2);
const yo = t.filas.find(f => f.soy_yo);
check('historia 8: la tabla trae días cumplidos y racha', yo.dias === 1 && yo.racha === 1 && yo.pct === 25, JSON.stringify(yo));
check('la tabla sigue sin decir qué acción es', !JSON.stringify(t).match(/caminar|agua|estirar/));

// Historia 11: meta colectiva
check('meta colectiva oculta con menos de 5 personas', t.grupo === null);
await admin();
for (const n of [3, 4, 5]) {
  await db.exec(`insert into public.participantes (id, cohorte, alias, consentimiento_en, accion_a, accion_con_hueco, franja, dias_comprometidos, plan_en)
    values ('${U(n)}', 'PRUEBA', 'Extra ${n}', now(), 'agua', 'agua', 'comida', 2, now() - interval '30 days')`);
}
await db.exec(`insert into public.registros values ('${U(3)}', public.hoy_cdmx(), 'agua', true)`);
await como(1);
t = await rpc('public.tabla_liga()');
// comprometidos: 4 + 2 + 2 + 2 + 2 = 12; cumplidos: 1 + 1 + 1 = 3 -> 25 %
check('meta colectiva con 5 personas: % del grupo, sin nombres', t.grupo && t.grupo.participantes === 5 && t.grupo.pct === 25, JSON.stringify(t.grupo));

// Historia 10: indicadores agregados sin alias
await falla('la página no puede pedir los indicadores', `select * from public.indicadores('PRUEBA')`, 'permission denied');
await admin();
await db.exec(`update public.participantes set es_equipo = true where id in ('${U(1)}', '${U(2)}')`);
const ind = (await db.query(`select * from public.indicadores('prueba') where semana = date_trunc('week', public.hoy_cdmx()::timestamp)::date order by grupo`)).rows;
check('indicadores: equipo aparte de externos', ind.length === 2 && ind[0].grupo === 'equipo' && ind[1].grupo === 'externos', JSON.stringify(ind));
check('indicadores de la semana: externos 3 personas, 1 con registro, 1 de 6 días = 17 %',
  ind[1].participantes === 3 && ind[1].con_registro === 1 && ind[1].dias_comprometidos === 6 && ind[1].dias_cumplidos === 1 && ind[1].pct_cumplimiento === 17, JSON.stringify(ind[1]));
check('indicadores sin alias', !Object.keys(ind[0]).includes('alias') && !JSON.stringify(ind).includes('Lobo'));
const semanasInd = (await db.query(`select count(distinct semana)::int n from public.indicadores('PRUEBA')`)).rows[0].n;
check('indicadores: un renglón por semana desde el arranque', semanasInd >= 4, 'semanas ' + semanasInd);
await db.exec(`update public.participantes set es_equipo = false`);

// Historia 9: salir y borrar mis datos
await como(5);
await db.exec(`select public.borrar_mis_datos()`);
check('historia 9: tras borrar, ya no tengo alta', (await rpc('public.mi_estado()')).alta === false);
await admin();
const rastro = (await db.query(`select (select count(*) from auth.users where id='${U(5)}')::int u, (select count(*) from public.participantes where id='${U(5)}')::int p`)).rows[0];
check('historia 9: se borra el usuario y su fila', rastro.u === 0 && rastro.p === 0);
await db.exec(`delete from auth.users where id in ('${U(3)}', '${U(4)}'); insert into auth.users values ('${U(3)}')`);

// --- Cupo y cohorte cerrada ---
await admin();
await db.exec(`update public.cohortes set cupo = 2`);
await como(3);
await falla('cohorte llena', `select public.alta('PRUEBA','Tercero', true, false)`, 'cohorte_llena');
await falla('v0.5.1: con la cohorte llena no se puede averiguar si un alias existe',
  `select public.alta('PRUEBA','Lobo Gris', true, false)`, 'cohorte_llena');
await admin();
await db.exec(`update public.cohortes set cupo = 40, abierta = false`);
await como(3);
await falla('cohorte cerrada', `select public.alta('PRUEBA','Tercero', true, false)`, 'codigo_invalido');

// --- Borrado en cascada (lo usará "salir y borrar", iteración 2) ---
await admin();
await db.exec(`delete from auth.users where id='${U(1)}'`);
const quedan = (await db.query(`select count(*)::int n from public.registros where participante_id='${U(1)}'`)).rows[0].n;
check('borrar al usuario borra sus registros', quedan === 0);

// --- v0.5: la liga se asigna sola, 4 por liga y por orden de llegada ---
await admin();
await db.exec(`insert into public.cohortes (codigo, nombre) values ('LIGAS', 'Cohorte sin ligas creadas')`);
const V = n => `00000000-0000-0000-0000-0000000001${n}0`;
for (let i = 1; i <= 6; i++) {
  await admin();
  await db.exec(`insert into auth.users values ('${V(i)}')`);
  await db.exec(`reset role; set test.uid = '${V(i)}'; set role authenticated;`);
  await db.exec(`select public.alta('LIGAS', 'Persona ${i}', true, true)`);
  if (i <= 5) await db.exec(`select public.guardar_plan(array['caminar'], 'comida', 3)`);
}
check('v0.5: quien todavía no guarda su plan no tiene liga', (await rpc('public.tabla_liga()')).estado === 'sin_liga');
await admin();
const ligasNuevas = (await db.query(`select l.nombre, l.tabla_encendida, count(p.id)::int n
  from public.ligas l left join public.participantes p on p.liga_id = l.id
  where l.cohorte = 'LIGAS' group by l.id order by l.id`)).rows;
check('v0.5: las ligas se crean solas: 4 en la «Liga 1» y la quinta persona abre la «Liga 2»',
  ligasNuevas.length === 2 && ligasNuevas[0].nombre === 'Liga 1' && ligasNuevas[0].n === 4
  && ligasNuevas[1].nombre === 'Liga 2' && ligasNuevas[1].n === 1, JSON.stringify(ligasNuevas));
check('v0.5: las ligas que se crean solas nacen con la tabla encendida', ligasNuevas.every(l => l.tabla_encendida));
await db.exec(`reset role; set test.uid = '${V(1)}'; set role authenticated;`);
let tl = await rpc('public.tabla_liga()');
check('v0.5: la primera persona ve su liga completa sin que el equipo haga nada', tl.estado === 'encendida' && tl.liga === 'Liga 1' && tl.filas.length === 4, JSON.stringify(tl));
// Quien ya tenía plan y no tenía liga (planes de la 0.4): la recibe al correr el archivo otra vez
await admin();
await db.exec(`update public.participantes set liga_id = null where id = '${V(5)}'`);
await db.exec(schema);
const repuesta = (await db.query(`select l.nombre from public.participantes p join public.ligas l on l.id = p.liga_id where p.id = '${V(5)}'`)).rows;
check('v0.5: al correr el archivo otra vez, quien tenía plan y no tenía liga entra a una', repuesta.length === 1 && repuesta[0].nombre === 'Liga 2', JSON.stringify(repuesta));

console.log(`\n${ok} pruebas pasaron, ${mal} fallaron`);
process.exit(mal ? 1 : 0);
