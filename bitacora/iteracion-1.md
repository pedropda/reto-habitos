# Bitácora · Iteración 1 (23 al 29 de noviembre de 2026)

**Objetivo de la iteración:** «Entro, elijo mi hueco y registro».

**Historias comprometidas:** 1 a 6.

| Campo | Registro |
|---|---|
| Historias terminadas | _Por llenar el domingo 29._ |
| Quién hizo qué | _Por llenar._ |
| Evidencia (capturas, liga, versión) | _Por llenar: enlace publicado, capturas del tablero Kanban antes y después, capturas de la página con datos de prueba._ |
| Problemas y cómo se resolvieron | _Por llenar._ |
| Qué aprendimos | _Por llenar._ |
| Qué cambia para la siguiente iteración | _Por llenar._ |

## Registro por día

### Miércoles 25 de noviembre

- Se escribió la versión 0.1 del código: base de datos (`supabase/schema.sql`) y página (`index.html`, `css/`, `js/`), con apoyo de una herramienta de inteligencia artificial (Claude).
- Historias cubiertas en código: 1 (alta con alias y consentimiento), 2 (micro-acciones), 3 (hueco y días, con sorteo), 4 (registro sí/no de hoy y ayer), 5 (tabla de la liga por % de la meta propia) y la parte de base de datos de la 6 (reglas de acceso, ligas e interruptor de tabla).
- Pruebas automáticas en local: 44 comprobaciones de la base de datos y 37 de la página en tamaño celular, todas aprobadas. La autenticación de Supabase estuvo simulada.
- Se creó el proyecto de Supabase (plan Free, región us-east-1), se activó el acceso anónimo y se corrió `schema.sql`. Comprobado: 10 acciones en el catálogo, reglas de acceso activas en las 5 tablas y, sin sesión, la API rechaza tablas y funciones.
- Se creó el repositorio público `pedropda/reto-habitos` y se publicó con GitHub Pages: https://pedropda.github.io/reto-habitos/
- La cohorte `PRUEBA` se cerró porque su código está en el repositorio público. El equipo prueba con una cohorte privada cuyo código no se escribe en el repositorio.
- **Falta para cerrar la historia 6:** la primera alta real desde un celular con el enlace del equipo.
- Primera alta real desde un celular (Pedro): alias, micro-acciones y hueco funcionaron con el enlace del equipo. Falta confirmar el registro diario y la tabla.
- Adelanto de la iteración 2: se escribió el código de las historias 7 a 11 y se publicó como **versión 0.2**, antes de invitar a participantes, para no cambiar la página con la prueba en curso. Pruebas en local: 66 comprobaciones de base de datos y 55 de la página.
- Catálogo nuevo de 10 micro-acciones en 4 categorías (borrador, pendiente de la revisión del profesional de la salud) y rediseño de la interfaz: tema oscuro, tarjetas por categoría, un solo toque para marcar, semana y racha arriba. Capturas con datos de prueba: `docs/pantallas-v0.2.png`.

### Jueves 26 de noviembre

- Alta con el enlace del equipo desde Chrome en computadora (Pedro, con apoyo de Claude): alias, dos micro-acciones, hueco «antes de clase» y 5 días por semana. El plan se guardó. Falta confirmar el registro diario y la tabla con uso real; el primer registro es esta noche.
- **Error encontrado con uso real:** con «Salir a caminar» y «Apagar pantallas antes de dormir», el sorteo le dio el hueco «antes de clase» a apagar pantallas. Corrección propuesta y probada en local (11 comprobaciones): `reto-habitos-v0.3/supabase/propuesta-sorteo-hueco.sql`. No está aplicada: decide el equipo, porque cambia el sorteo de la hipótesis 1.
- Se preparó la **versión 0.3** en la carpeta `reto-habitos-v0.3` (fuera del repositorio), con apoyo de Claude: marca **Racha**, logo, ícono en la pestaña del navegador, tema claro y oscuro y ajustes de interfaz. Pruebas en local: 79 comprobaciones de la página y 66 de la base de datos, todas aprobadas. El nombre «Racha» quedó confirmado ese mismo día y los archivos se copiaron al repositorio. Falta el commit y el push: hasta entonces la página pública sigue en la 0.2.
- Tablero de Miro: tarjetas nuevas en el Kanban (error del sorteo, versión 0.3 e idea H25) y dos marcos nuevos, «Fase 3 · Racha: marca y versión 0.3» y «Más adelante · Racha dentro de un asistente de IA».
- Se descargaron las grabaciones y transcripciones de las clases del 23 y del 25 de noviembre. Para el lunes 30 el profesor pidió mostrar lo que ya esté terminado del backlog.

### Viernes 27 de noviembre · punto de control

- ¿El registro diario funciona en celular con el enlace público? _Sí / No._
- Si no: se activa el plan B (Google Forms con hoja de cálculo).

### Sábado 28 de noviembre

- **Aclaración sobre la versión 0.3:** quedó publicada el mismo 26-nov (commit `f1617a5`); la página pública ya es Racha desde ese día.
- **Revisiones externas pedidas.** El aviso de privacidad se mandó a revisión con un profesor de Derecho Informático de la EBC (quién puede firmar como responsable, si el registro diario cuenta como dato sensible, qué hay que informar por tener los servidores en Estados Unidos y qué pide la ley de 2025). El catálogo de micro-acciones y la frase «no es diagnóstico ni consejo médico» se mandaron a revisión con dos profesionales de la salud. Se pidieron respuestas para el 2 y el 3 de diciembre. Falta la respuesta de los tres.
- **Responsable del aviso.** Ana del Carmen Tamayo Aranday, con su correo de la EBC: lleva la privacidad del proyecto desde la Fase 2. Sus datos ya están en `js/config.js`, así que el aviso deja de decir «por definir». Falta avisar al profesor, con copia a Ana, y su visto bueno antes de publicar.
- **Revisión de la página con una sola pregunta: ¿qué hace que alguien vuelva mañana?** Con apoyo de Claude se recorrió cada pantalla. El registro diario ya estaba bien (abre en hoy, un toque, semana y racha arriba). Se encontraron y corrigieron estos puntos, como **versión 0.4**:
  - *Sorteo del hueco.* La corrección del 26-nov se integró a `supabase/schema.sql`: las acciones con momento propio no se llevan el hueco. Se agregó `participantes.hueco_sorteado` para que el indicador 4 use solo a quienes sí tuvieron sorteo, y una reparación para los planes guardados antes.
  - *Sin recompensa después del toque.* Ahora el primer «sí» del día responde «Día cumplido. Racha: N días».
  - *Un día olvidado no avisaba.* Si ayer quedó sin registrar y la meta de la semana sigue abierta, la pestaña «Ayer» lleva un punto.
  - *El selector del hueco estorbaba en el registro.* Se pasó a «Mis datos».
  - *El alta hablaba del «sorteo» y repetía tres veces lo de la privacidad.* Se recortó el texto; el aviso y las dos casillas no se tocaron.
  - *Pantalla de inicio del celular.* En iPhone, una página agregada a la pantalla de inicio se abre aparte del navegador y no comparte la sesión: la persona vería otra vez el alta y acabaría con dos alias. Ahora el alta pide no agregarla y, si alguien la abre así sin sesión, la página lo manda a su navegador. Falta probarlo en un iPhone real.
- **Lo que se decidió no cambiar,** después de ver las pantallas: los cuatro huecos se quedan (son momentos concretos del día de quien trabaja y estudia, y la hipótesis 1 depende de ellos); los días por semana siguen sin valor por defecto (la pantalla mide contra la meta propia, y una meta inflada desanima); el catálogo sigue mostrando las 10 acciones (mostrar solo 4 dirigiría la elección).
- **Pruebas en local:** 66 comprobaciones de la base de datos, 22 del sorteo y 90 de la página, todas aprobadas. De paso se corrigió una prueba que fallaba en el repositorio desde que `js/config.js` trae la llave publicable (esperaba un `config.js` vacío).
- **Base de datos actualizada en Supabase (28-nov).** Se corrieron los cambios de la 0.4 con `supabase/migracion-0.4.sql`: son las mismas instrucciones de `schema.sql` que cambian entre la 0.3 y la 0.4, probadas antes en local contra la base anterior. Comprobado después en Supabase: las dos columnas nuevas, los dos momentos del catálogo, las funciones `guardar_plan` y `mi_estado` nuevas y los permisos sin cambio. En ese momento había 3 altas, 1 plan guardado y **0 registros diarios**: todavía nadie ha marcado un día con el Supabase real.
- **Falta para publicar la 0.4:** commit y push; hacer el primer registro diario real en un celular con el enlace del equipo.
- **Recordatorio diario:** el mensaje lleva el enlace sin código (`https://pedropda.github.io/reto-habitos/`), que entra directo al registro de quien ya tiene alta.
- Capturas con datos de prueba: `docs/pantallas-v0.4.png`.

### Domingo 29 de noviembre · revisión y retrospectiva

- _Por llenar. Versión 0.1 publicada y sorteo de las ligas._

---

Las capturas usan solo datos de prueba o resultados agregados, nunca alias reales.
