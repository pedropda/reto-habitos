# Bitácora · Iteración 1 (23 al 29 de noviembre de 2026)

**Objetivo de la iteración:** «Entro, elijo mi hueco y registro».

**Historias comprometidas:** 1 a 6.

| Campo | Registro |
|---|---|
| Historias terminadas | De las comprometidas (1 a 6): la 1, la 2, la 3 y la 6 están publicadas y probadas; el sorteo de la 3 se corrigió en la versión 0.4. La 4 (registro diario) quedó comprobada con uso real el 29-nov: 4 registros de una persona en dos días. La 5 (tabla de la liga) está publicada y pasa las pruebas en local, pero sigue «en progreso» hasta verla con más de una persona. Adelanto de la iteración 2: las historias 7 a 11 están publicadas desde la versión 0.2. |
| Quién hizo qué | Pedro, con apoyo de Claude: código, base de datos, publicación, pruebas, marca, tablero y esta bitácora. Ana: responsable del aviso de privacidad (confirmó el 28-nov). Las demás aportaciones las registra cada integrante. |
| Evidencia (capturas, liga, versión) | Página: https://pedropda.github.io/reto-habitos/ · Versiones: 0.2 (`52ec93c`, 25-nov), 0.3 (`f1617a5`, 26-nov) y 0.4 (`a7fd62b`, 28-nov) · Capturas con datos de prueba: `docs/pantallas-v0.2.png`, `docs/pantallas-v0.3.png` y `docs/pantallas-v0.4.png` · Tablero Kanban en Miro, actualizado el 29-nov. Faltan las capturas del tablero. |
| Problemas y cómo se resolvieron | (1) El sorteo dio el hueco a una acción que ya tiene su propio momento del día; se encontró con la primera alta real y se corrigió en la 0.4, con la base de datos actualizada el 28-nov. (2) El código de la cohorte de prueba quedó en el repositorio público; se cerró esa cohorte y el equipo usa una privada. (3) En iPhone, la página agregada a la pantalla de inicio no comparte la sesión; el alta ahora pide no agregarla. Falta probarlo en un iPhone real. (4) Una prueba fallaba desde que `js/config.js` trae la llave publicable; se corrigió. |
| Qué aprendimos | El uso real encuentra lo que las pruebas en local no: el error del sorteo salió con la primera alta. Publicar las historias 7 a 11 antes de invitar evita cambiar la página con la prueba en curso. Construimos más rápido de lo que usamos: cuatro versiones en una semana y, al cierre, registros diarios de una sola persona. Lo que falta es uso, no código. |
| Qué cambia para la siguiente iteración | No se cambia la interfaz hasta tener datos de uso real. Primero: el sorteo de las ligas y el envío del enlace a los 12 externos. El equipo registra su día cada noche desde el lunes 30. Se escribe la consulta del indicador 4 con `hueco_sorteado` y se dice en el Anexo F. Se cierran las revisiones externas (2 y 3 de diciembre). |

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

- ¿El registro diario funciona en celular con el enlace público? Sin comprobar ese día. Se comprobó después: hay registros del 28 y del 29-nov (ver la entrada del 29).
- El plan B (Google Forms con hoja de cálculo) no se activó.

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

- **Versión 0.4 publicada.** El commit `a7fd62b` del 28-nov ya está en el repositorio público; la página pública es la 0.4.
- **Responsable del aviso: confirmado.** Ana aceptó por mensaje el 28-nov por la noche figurar como responsable, con su correo de la EBC. Con eso se cierra el «visto bueno» que la entrada del 28-nov dejaba pendiente. Sigue pendiente la revisión legal del aviso (respuesta pedida para el 2 de diciembre); si la revisión dice que debe firmar otra persona, se cambia.
- **Respuesta del profesor del Hackathon (29-nov).** Contestó al correo sobre el aviso y el responsable: revisará el tablero y los entregables, y se comenta el lunes 30 en clase. No pidió cambios.
- **Tablero de Miro.** Las historias 7 a 11 (publicadas desde la 0.2) y las tres tarjetas de la 0.4 pasaron a «Finalizado»; la columna se ensanchó para que quepan. La historia 4 y la tarjeta de la prueba interna también pasaron a «Finalizado»; «En progreso» conserva la historia 5 hasta verla con más de una persona.
- **Registro diario comprobado con uso real.** Corte del 29-nov en Supabase: 3 altas, 1 plan guardado y 4 registros de una persona, del 28 y del 29-nov, todos cumplidos.
- **Sigue pendiente:** la prueba en un iPhone, el envío del enlace a los 12 externos, el sorteo de las ligas y las respuestas de las tres revisiones externas.
- **Retrospectiva.** El resumen de la iteración está en la tabla del inicio. Lo redactó Pedro con apoyo de Claude a partir de este registro; el resto del equipo puede agregar lo suyo.

---

Las capturas usan solo datos de prueba o resultados agregados, nunca alias reales.
