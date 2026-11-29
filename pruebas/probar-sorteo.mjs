// Prueba del sorteo del hueco (versión 0.4). La corrección ya es parte de schema.sql.
// Corre schema.sql en un Postgres local y revisa el sorteo y la reparación de planes viejos.
// Uso: node probar-sorteo.mjs ../supabase/schema.sql
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const schema = readFileSync(process.argv[2], 'utf8');
const db = new PGlite();
let ok = 0, mal = 0;
const check = (nombre, cond, extra = '') => {
  if (cond) { ok++; console.log('  ok  ', nombre); } else { mal++; console.log('  FALLA', nombre, extra); }
};

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
await db.exec(schema);
await db.exec(schema);
check('schema.sql con la corrección del sorteo corre dos veces sin error', true);
await db.exec(`update public.cohortes set cupo = 1000 where codigo = 'PRUEBA'`).catch(() => {});

let n = 0;
// Da de alta a una persona nueva, guarda su plan y devuelve su estado
async function persona(acciones, franja = 'antes_clase') {
  const id = randomUUID();
  await db.exec(`reset role; set test.uid = '';`);
  await db.exec(`insert into auth.users values ('${id}')`);
  await db.exec(`set test.uid = '${id}'; set role authenticated;`);
  await db.exec(`select public.alta('PRUEBA', 'Persona${++n}', true, false)`);
  await db.query(`select public.guardar_plan($1::text[], $2, 5)`, [acciones, franja]);
  const r = (await db.query(`select public.mi_estado() as r`)).rows[0].r;
  await db.exec(`reset role; set test.uid = '';`);
  return r;
}
const cuenta = async (acciones, veces) => {
  const c = {};
  for (let i = 0; i < veces; i++) { const e = await persona(acciones); c[e.accion_con_hueco] = (c[e.accion_con_hueco] || 0) + 1; }
  return c;
};

// El caso que se encontró con uso real
let c = await cuenta(['caminar', 'pantallas'], 40);
check('caminar + «apagar pantallas antes de dormir»: el hueco siempre va a caminar (40 de 40)', c.caminar === 40, JSON.stringify(c));
c = await cuenta(['pantallas', 'caminar'], 40);
check('igual si se eligen en el otro orden (40 de 40)', c.caminar === 40, JSON.stringify(c));
c = await cuenta(['levantarse', 'agua'], 20);
check('«levantarte a tu hora» tampoco se lleva el hueco (20 de 20 van al agua)', c.agua === 20, JSON.stringify(c));

// Dos acciones libres: el sorteo sigue siendo al azar
c = await cuenta(['caminar', 'agua'], 80);
check('dos acciones sin momento propio: se sigue sorteando (las dos salen, ninguna menos de 20 de 80)',
  (c.caminar || 0) >= 20 && (c.agua || 0) >= 20 && (c.caminar || 0) + (c.agua || 0) === 80, JSON.stringify(c));

// Ninguna puede llevar hueco
let e = await persona(['pantallas', 'levantarse']);
check('dos acciones con momento propio: nadie lleva hueco', e.accion_con_hueco === null, JSON.stringify(e.accion_con_hueco));
e = await persona(['pantallas']);
check('una sola acción con momento propio: sin hueco', e.accion_con_hueco === null);
e = await persona(['caminar']);
check('una sola acción libre: lleva hueco, como antes', e.accion_con_hueco === 'caminar');

// Lo que recibe la página
e = await persona(['caminar', 'pantallas']);
const pant = e.acciones.find(a => a.id === 'pantallas'), cam = e.acciones.find(a => a.id === 'caminar');
check('mi_estado manda el momento de cada acción', pant.momento === 'antes de dormir' && cam.momento === null, JSON.stringify(e.acciones));
check('la acción con hueco sigue yendo primero', e.acciones[0].id === 'caminar');
check('el plan sigue guardándose una sola vez', await (async () => {
  const id = (await db.query(`select id from public.participantes order by plan_en desc limit 1`)).rows[0].id;
  await db.exec(`set test.uid = '${id}'; set role authenticated;`);
  try { await db.query(`select public.guardar_plan(array['agua'], 'comida', 3)`); return false; }
  catch (err) { return err.message.includes('plan_ya_guardado'); }
  finally { await db.exec(`reset role; set test.uid = '';`); }
})());

// hueco_sorteado: solo true cuando hubo sorteo de verdad
const sorteado = async acciones => {
  const est = await persona(acciones);
  const r = await db.query(`select hueco_sorteado from public.participantes where alias = $1`, [est.alias]);
  return r.rows[0].hueco_sorteado;
};
check('dos acciones libres: hueco_sorteado = true', await sorteado(['caminar', 'agua']) === true);
check('una libre y una con momento propio: hueco_sorteado = false', await sorteado(['caminar', 'pantallas']) === false);
check('dos con momento propio: hueco_sorteado = false', await sorteado(['pantallas', 'levantarse']) === false);
check('una sola acción: hueco_sorteado = false', await sorteado(['caminar']) === false);

// mi_estado manda el día en que se guardó el plan
e = await persona(['caminar', 'agua']);
check('mi_estado manda plan_desde = hoy para un plan recién guardado', e.plan_desde === e.hoy, JSON.stringify([e.plan_desde, e.hoy]));

// Reparación de planes guardados antes de la corrección
const viejo = async (acciones, conHueco) => {
  const est = await persona(acciones);
  await db.query(`update public.participantes set accion_con_hueco = $2, hueco_sorteado = null where alias = $1`, [est.alias, conHueco]);
  return est.alias;
};
const v1 = await viejo(['caminar', 'pantallas'], 'pantallas');   // el caso real del 26-nov
const v2 = await viejo(['pantallas', 'levantarse'], 'levantarse');
const v3 = await viejo(['caminar', 'agua'], 'agua');             // sorteo viejo válido
const v4 = await viejo(['caminar', 'pantallas'], 'caminar');     // quedó bien, pero no fue sorteo válido
const v5 = await viejo(['pantallas'], 'pantallas');
await db.exec(schema);
const fila = async alias => (await db.query(`select accion_con_hueco as h, hueco_sorteado as s from public.participantes where alias = $1`, [alias])).rows[0];
let f = await fila(v1);
check('reparación: el hueco mal puesto en «pantallas» pasa a caminar y no cuenta como sorteado', f.h === 'caminar' && f.s === false, JSON.stringify(f));
f = await fila(v2);
check('reparación: dos acciones con momento propio quedan sin hueco', f.h === null && f.s === false, JSON.stringify(f));
f = await fila(v3);
check('reparación: un sorteo viejo entre dos acciones libres se conserva y cuenta como sorteado', f.h === 'agua' && f.s === true, JSON.stringify(f));
f = await fila(v4);
check('reparación: libre + momento propio conserva su hueco, sin contar como sorteado', f.h === 'caminar' && f.s === false, JSON.stringify(f));
f = await fila(v5);
check('reparación: una sola acción con momento propio queda sin hueco', f.h === null && f.s === false, JSON.stringify(f));
await db.exec(schema);
const f2 = await fila(v3), f1 = await fila(v1);
check('la reparación corrida otra vez no cambia nada', f2.h === 'agua' && f2.s === true && f1.h === 'caminar' && f1.s === false);

console.log(`\n${ok} pruebas pasaron, ${mal} fallaron`);
process.exit(mal ? 1 : 0);
