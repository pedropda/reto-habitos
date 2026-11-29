# Racha

Página web de reto por cohorte para personas que trabajan y estudian. Cada quien entra con un alias, elige 1 o 2 micro-acciones de 5 a 15 minutos, declara el hueco de su día, marca sí o no cada día y ve una tabla que premia cumplir **su propia meta**, no quién hace más.

Proyecto del Hackathon «Tendencias en nuevas tecnologías» (EBC, 2026). Hasta la versión 0.2 se llamó «Reto de hábitos»; desde la 0.3 la marca es **Racha**. El repositorio y el enlace conservan el nombre anterior para no romper los enlaces de invitación.

**Versión 0.4 (28 de noviembre de 2026).** Ajustes para que la gente vuelva cada día, antes de invitar a participantes:

- **Corrección del sorteo del hueco.** Las acciones con momento propio («Apagar pantallas antes de dormir», «Levantarte a tu hora») ya no se llevan el hueco. La base de datos anota en `hueco_sorteado` a quién sí se le sorteó.
- **Confirmación al cumplir.** El primer «sí» del día responde «Día cumplido. Racha: N días».
- **Ayer sin registrar.** Si ayer quedó en blanco y la meta de la semana sigue abierta, la pestaña «Ayer» lleva un punto.
- **El hueco se mueve desde «Mis datos».** El registro diario queda solo con la semana, la racha y las acciones.
- **El alta dice menos** y ya no habla del «sorteo».
- **Pantalla de inicio.** Si alguien abre la página desde el ícono de la pantalla de inicio sin sesión, la página lo manda a su navegador en lugar de ofrecerle otra alta (ver «Pendientes»).

Esta versión **sí cambia la base de datos**. En una base nueva basta correr `supabase/schema.sql` completo. En el proyecto del equipo los cambios ya se aplicaron el 28-nov con `supabase/migracion-0.4.sql`.

![Pantallas de la versión 0.4, con datos de prueba](docs/pantallas-v0.4.png)

**Versión 0.3 (26 de noviembre de 2026).** Mismas historias 1 a 11 de la versión 0.2, más: marca y logo, ícono en la pestaña del navegador, tema claro y oscuro (sigue al celular y se puede cambiar) y ajustes de interfaz.

![Pantallas de la versión 0.3, con datos de prueba](docs/pantallas-v0.3.png)

## Qué hay en este repositorio

| Ruta | Qué es |
|---|---|
| `index.html`, `css/`, `js/app.js` | La página. Es estática: se publica tal cual con GitHub Pages |
| `js/tema.js` | Tema claro u oscuro. La preferencia se guarda solo en el navegador de cada quien (`racha.tema`); no viaja a la base de datos |
| `img/`, `site.webmanifest` | Logo, ícono de la pestaña (`favicon.svg` y PNG), ícono para la pantalla de inicio del celular y manifiesto |
| `js/config.js` | URL y llave **publicable** de Supabase, y los datos del aviso de privacidad |
| `aviso.html` | Aviso de privacidad completo (borrador) |
| `supabase/schema.sql` | Base de datos: tablas, reglas de acceso y funciones |
| `supabase/migracion-0.4.sql` | Lo que se corrió en Supabase el 28-nov para pasar de la 0.3 a la 0.4: las mismas instrucciones de `schema.sql` que cambian. Se puede correr varias veces |
| `supabase/propuesta-sorteo-hueco.sql` | Nota histórica: la propuesta del 26-nov ya está integrada en `schema.sql` (versión 0.4). No hay nada que correr ahí |
| `pruebas/` | Pruebas automáticas de la base de datos y de la página |
| `bitacora/` | Bitácora de proyecto, una entrada por iteración |

## Cómo funciona

- **Sin servidor propio.** La página habla directo con Supabase. El alta usa el acceso anónimo de Supabase: no hay nombre, correo ni teléfono.
- **Las reglas viven en la base de datos.** Nadie escribe directo en las tablas; todo pasa por funciones que validan: solo se registra hoy y ayer, el día se calcula con la hora de la Ciudad de México, cada persona solo lee sus propios registros y la tabla de la liga nunca dice qué acción hizo cada quien.
- **Sorteo del hueco.** Quien elige 2 acciones recibe un sorteo: una lleva hueco del día y la otra no. Sirve para medir si el hueco ayuda. Las acciones que ya traen su momento («antes de dormir», «al despertar») no entran al sorteo; `participantes.hueco_sorteado` dice a quién sí se le sorteó.
- **% de la meta propia** = días cumplidos de la semana entre días comprometidos, con tope de 100 %. La semana empieza el lunes.

## Puesta en marcha

1. **Supabase.** Crear un proyecto. En *Authentication > Sign In / Providers*, activar **Allow anonymous sign-ins**.
2. **Base de datos.** En *SQL Editor*, pegar todo `supabase/schema.sql` y correrlo. Se puede correr varias veces.
3. **Configuración.** Copiar la *Project URL* y la llave *publishable* (`sb_publishable_...`) a `js/config.js`.
4. **Publicar.** En GitHub: *Settings > Pages > Deploy from a branch > main / (root)*.
5. **Probar.** Abrir `https://<usuario>.github.io/<repositorio>/?c=PRUEBA` desde un celular.
6. **Cerrar la cohorte de prueba.** `PRUEBA` aparece en este repositorio público, así que cualquiera podría usarla. Después de probar, poner `cohortes.abierta = false` en `PRUEBA` y crear una cohorte con un código privado que **no** se escriba en el repositorio. El código del enlace funciona como contraseña de registro.

## Operación (desde el panel de Supabase, *Table Editor*)

| Para… | Se hace así |
|---|---|
| Crear la cohorte real | Nueva fila en `cohortes` con un `codigo` en MAYÚSCULAS difícil de adivinar. El enlace de invitación es `.../?c=CODIGO` |
| Cerrar las altas | `cohortes.abierta = false` |
| Crear ligas | Nuevas filas en `ligas` con la `cohorte` y un `nombre` |
| Asignar a alguien a una liga | Poner el `id` de la liga en `participantes.liga_id` |
| Encender o apagar la tabla de una liga | `ligas.tabla_encendida` |
| Marcar a los integrantes del equipo | `participantes.es_equipo = true` (se reportan aparte) |
| Saber quién entra a la comparación del hueco (indicador 4) | Solo `participantes.hueco_sorteado = true` |
| Mandar el recordatorio diario | El enlace sin código (`https://<usuario>.github.io/<repositorio>/`) lleva directo al registro a quien ya tiene alta. El enlace con `?c=CODIGO` es solo para invitar |
| Dar de baja a alguien (si no puede usar el botón «Salir y borrar mis datos») | Borrar su usuario en *Authentication > Users*; sus datos se borran en cascada |

## Reglas del repositorio

- **Nunca** se sube la llave secreta (`sb_secret_...`), la contraseña de la base de datos ni datos reales.
- La llave publicable sí puede estar en `js/config.js`: está hecha para verse en el navegador y solo permite lo que las reglas de acceso dejan.
- Las capturas de la bitácora y del mural usan solo datos de prueba o resultados agregados, nunca alias reales.

## Pruebas

```
cd pruebas
npm install
npm test
```

`probar-sql.mjs` corre `schema.sql` en un Postgres local y revisa las reglas (66 comprobaciones). `probar-sorteo.mjs` revisa el sorteo del hueco y la reparación de los planes anteriores a la corrección (22 comprobaciones; también con `npm run sorteo`). `probar-pagina.mjs` abre la página en un navegador con tamaño de celular y recorre el flujo completo contra ese mismo Postgres (90 comprobaciones; las de la versión 0.4 revisan la confirmación al cumplir, el punto de «ayer», el hueco en «Mis datos» y la apertura desde la pantalla de inicio). En todas, la autenticación de Supabase está simulada: la prueba con el Supabase real se hace a mano con el enlace del equipo.

## Pendientes y decisiones abiertas

- **Qué cuenta como «día cumplido» con 2 acciones.** Hoy cuenta si se cumplió al menos una. Se cambia en una sola función (`dias_cumplidos`).
- **Catálogo de micro-acciones.** Es un borrador. El 28-nov se pidió la revisión a dos profesionales de la salud; falta su respuesta.
- **Aviso de privacidad.** Firma como responsable Ana del Carmen Tamayo Aranday, con su correo de la EBC (`js/config.js`). El 28-nov se pidió la revisión legal del aviso a un profesor de Derecho Informático de la EBC; falta su respuesta.
- **Sorteo del hueco y acciones con momento propio.** Corregido en la versión 0.4. Efecto en la medición: quien combina una acción con momento propio y otra sin él ya no entra al sorteo, así que el indicador 4 se calcula solo con `hueco_sorteado = true`. Falta escribir esa consulta (hoy `indicadores()` no compara acción con hueco contra acción sin hueco) y decirlo en el Anexo F.
- **«Tender tu cama»** se dejó sin momento propio. El equipo decide si también lo lleva (`catalogo.momento`).
- **Pantalla de inicio del celular.** En iPhone, cualquier página agregada a la pantalla de inicio se abre aparte del navegador y no comparte la sesión. Por eso el alta pide no agregarla y, si alguien la abre así sin sesión, la página lo manda a su navegador. Falta probarlo en un iPhone real.
- **Alta en una sola frase** («Voy a *caminar* *antes de clase*, *4 días* a la semana») y recordatorios propios: ideas para la siguiente iteración.
- **Racha (la cuenta de días).** Cuenta días cumplidos seguidos, con un comodín por semana. Alternativa por decidir: contarla por semanas cumplidas.
- **Indicadores (historia 10).** Se consultan en el SQL Editor con `select * from public.indicadores('CODIGO');` y se exportan desde ahí, sin alias.
- Todo se borra a más tardar el 31 de diciembre de 2026.
