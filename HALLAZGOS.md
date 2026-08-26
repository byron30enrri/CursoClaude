# Hallazgos

Lo que la suite descubrió al contrastar el sistema entregado contra `ESPECIFICACION.md`.

Cuando se levantó la red, cada hallazgo quedó con su prueba escrita y marcada como fallo esperado
(`todo` del runner de Node), para que `verificar.sh` sirviera de puerta desde el primer día: un
hallazgo conocido no la ponía en rojo, una regresión nueva sí. El avance se midió contando marcas
quitadas: **5 → 4 → 2 → 1 → 0**.

> **Estado: los 10 hallazgos están cerrados** (los 9 del sistema entregado más H6, que salió del
> análisis de la migración a Postgres). La suite corre con 45 pruebas, 45 en verde y ninguna marca
> de fallo esperado. Desde ahora, cualquier rojo de `verificar.sh` es una regresión.

Se dejan anotados con su historia completa: son lo que el sistema entregado hacía mal y la
evidencia de cómo se cerró cada uno.

- **Comportamiento** — el código hace algo que contradice la especificación.
- **Estructura** — la condición no se puede probar sin cambiar el código.

## Comportamiento

| # | Condición (de la especificación) | Qué hacía el sistema entregado | Clase | Prueba | Cierre |
|---|---|---|---|---|---|
| H1 | E13 · La tarifa con luz (₡20.000) rige desde las **17:00**: la luz se enciende a las 5 de la tarde y ese partido ya va con luz | Cobraba ₡15.000 a las 17:00; la tarifa alta arrancaba a las 18:00. Estaba escrito tres veces (`server.js:127`, `server.js:279`, `server.js:369`), así que el mismo error aparecía en la tabla de disponibilidad, en el cobro y en el precio estimado | comportamiento | `test/tarifas.test.js::el bloque de las 17:00, el primero con luz, se cobra a ₡20.000` | **cerrado** · ver abajo |
| H2 | E6 · El teléfono es obligatorio | Aceptaba la reserva con el teléfono vacío y la guardaba. El cliente quedaba sin forma de ser ubicado, y todas las reservas sin teléfono compartían el mismo contador de frecuente | comportamiento | `test/datos-de-la-reserva.test.js::no guarda la reserva si el teléfono viene vacío` | **cerrado** · ver abajo |
| H3 | E6 · El teléfono son exactamente 8 dígitos | No validaba el formato: aceptaba 7 dígitos, 9 dígitos y texto libre | comportamiento | `test/datos-de-la-reserva.test.js::no guarda la reserva si el teléfono no son 8 dígitos` | **cerrado** · ver abajo |
| H4 | E18 · Las reservas canceladas no cuentan para el descuento de frecuente | Las contaba: el `COUNT(*)` del conteo mensual no filtraba por estado. Con dos reservas activas y una cancelada, la siguiente ya salía con 10% de descuento | comportamiento | `test/cliente-frecuente.test.js::las reservas canceladas no cuentan para el descuento` | **cerrado** · ver abajo |
| H5 | E21, E22 · El plazo de cancelación se mide contra la **hora** de inicio del partido | Comparaba solo la fecha (`reserva.fecha > hoy`). Un partido de mañana a las 8:00 se cancelaba sin cargo a las 11 de la noche de hoy, con 9 horas de margen. El mismo defecto endurecía el otro lado: un partido de hoy a las 21:00 no se podía cancelar ni a las 8 de la mañana | comportamiento | `test/cancelacion.test.js::no cancela un partido de mañana temprano si ya es de noche` | **cerrado** · ver abajo |
| H6 | E9 · Un bloque vendido no se vuelve a vender | Entre el chequeo de disponibilidad y la inserción había un hueco sin transacción ni restricción: dos peticiones simultáneas podían vender el mismo bloque. Con el sistema en una sola máquina era improbable; al desplegarlo en serverless (varias instancias a la vez) dejó de serlo. No lo descubrió la suite original: salió del análisis de la migración a Postgres | comportamiento | `test/ocupacion.test.js::la base rechaza una segunda reserva activa del mismo bloque aunque el chequeo se salte` | **cerrado** · ver abajo |

## Estructura

Ninguno de estos rompe una regla del negocio: son lo que impidió probar el sistema como se debía
y obligó a rodearlo con andamiaje. Se anotan porque son la deuda que hay que pagar antes —o
durante— cada arreglo de comportamiento.

| # | Qué no se pudo hacer | Por qué | Clase | Rodeo mientras tanto | Cierre |
|---|---|---|---|---|---|
| S1 | Arrancar el sistema contra una base de datos de prueba | `server.js` abría la base en una ruta fija (`__dirname/reservas.db`), no exportaba la app y llamaba a `listen()` al cargarse. No había configuración por entorno | estructura | `test/ayudas/servidor.js` copiaba `server.js` a un directorio temporal y lo arrancaba ahí, para no tocar la base de la administradora | **cerrado** · ver abajo |
| S2 | Comprobar la regla de las 24 horas de forma determinista | La hora del sistema se leía con `new Date()` dentro del manejador de la ruta; no había forma de inyectarle un reloj. Sin eso, el resultado de la prueba dependería de a qué hora se corra la suite | estructura | `test/ayudas/reloj-fijo.js` congela `Date` con `node --require` antes de cargar el servidor | **cerrado** · ver abajo |
| S3 | Probar la tarifa como unidad | El cálculo de la tarifa no existía como función: estaba escrito dentro del manejador de `POST /reservas` y repetido literal en la tabla de disponibilidad y en `/api/cotizar`. Un cambio de tarifa exigía tres ediciones y cualquiera de las tres se podía olvidar — era exactamente lo que sostenía a H1 | estructura | — | **cerrado** · ver abajo |
| S4 | Correr la suite en una máquina con el sistema levantado | El puerto 3000 estaba escrito en el código y no se podía configurar | estructura | `test/ayudas/puerto-de-prueba.js` redirigía el `listen` a un puerto libre | **cerrado** · ver abajo |

## Cierres

### S3 · La tarifa vive en un solo lugar

Commit **«Estructura: la tarifa vive en un solo lugar (paga S3)»**. El cálculo salió de los tres
lugares donde estaba copiado y quedó en `precios.js::calcularTarifa`, que `server.js` llama desde
la disponibilidad, el cobro y la cotización.

Evidencia de que no cambió comportamiento: la puerta dio lo mismo antes y después del commit —35
pruebas, 30 en verde y los mismos 5 hallazgos marcados—. El umbral quedó en las 18:00 a propósito:
mover no es arreglar.

Evidencia de que la deuda quedó pagada: `test/tarifa-unidad.test.js` comprueba la regla hora por
hora sin levantar el servidor, algo que antes era imposible.

### H1 · La luz se enciende a las 17:00

Commit **«Comportamiento: la tarifa con luz empieza a las 17:00 (cierra H1)»**. Una sola línea en
`precios.js`: `HORA_EN_QUE_SE_ENCIENDE_LA_LUZ` pasó de 18 a 17.

Evidencia: la prueba de H1 pasa **sin que se le tocara la aserción**; lo único que se le quitó fue
la marca de fallo esperado. Las marcas bajaron de 5 a 4 y la suite pasó de 30 a 34 pruebas en
verde (las 3 nuevas de unidad más la que cerró).

Por haber pagado S3 primero, el arreglo alcanzó de una vez a los tres lugares donde el negocio
veía el precio: la tabla de disponibilidad de las 17:00 ahora muestra ₡20.000, el cobro guarda
₡20.000 y el precio estimado del formulario dice ₡20.000.

### H2 y H3 · El teléfono es obligatorio y de 8 dígitos

Commit **«Comportamiento: el teléfono es obligatorio y de 8 dígitos (cierra H2 y H3)»**. La
validación entró junto a las demás en `POST /reservas`: el campo se normaliza con `trim()` y se
exige `^\d{8}$`. De paso desaparece una caída del servidor que nadie había anotado: una petición
sin el campo `telefono` reventaba la consulta del descuento con un valor `undefined`; ahora
normaliza a cadena vacía y se rechaza con un mensaje.

Evidencia: las dos pruebas pasan sin que se les tocara la aserción. Las marcas bajaron de 4 a 2.

### H4 · Frecuente es el que juega, no el que aparta

Commit **«Comportamiento: las canceladas no cuentan para el descuento (cierra H4)»**. Al conteo
mensual del teléfono se le agregó `AND estado = 'activa'`. Se podía llegar al 10% apartando y
cancelando, sin haber jugado nunca.

Evidencia: la prueba pasa sin que se le tocara la aserción, y las otras cuatro del descuento
—umbral en la cuarta, corte por mes, corte por teléfono, descuento sobre la tarifa con luz—
siguen en verde, así que el filtro no se comió ningún caso legítimo. Queda 1 marca.

### S1 y S4 · La base y el puerto se configuran

Commit **«Estructura: la base y el puerto se configuran, la app se exporta (paga S1 y S4)»**.
`CANCHA_TOTAL_DB` y `CANCHA_TOTAL_PUERTO` apuntan a donde haga falta, con los valores por defecto
de siempre; el servidor solo escucha cuando se lo arranca directamente y exporta la app.

Evidencia: el andamiaje se quedó sin sus dos rodeos. `test/ayudas/servidor.js` arranca `server.js`
tal cual, en su propio directorio, y `test/ayudas/puerto-de-prueba.js` se borró por innecesario.
La suite dio lo mismo antes y después —38 pruebas, 34 en verde, las mismas 4 marcas—, y ahora
además prueba el arranque real en vez de una copia.

Beneficio inmediato fuera de las pruebas: el sistema se puede levantar en una máquina donde el
3000 ya esté ocupado, que es exactamente lo que pasó al intentar correrlo en el equipo de trabajo.

### S2 · La regla de cancelación recibe el instante

Commit **«Estructura: la regla de cancelación recibe el instante (paga S2)»**. La decisión salió
del manejador de la ruta a `cancelaciones.js::sePuedeCancelar(reserva, ahora)`. En producción se le
pasa `new Date()`; una prueba le pasa el instante que quiera comprobar.

Evidencia: `test/cancelacion-unidad.test.js` recorre el borde de las 24 horas minuto a minuto sin
levantar el servidor y **sin mirar el reloj**, algo que antes era imposible.

Lo que queda, y es sano que quede: las pruebas de recorrido siguen congelando el `Date` del
proceso con `test/ayudas/reloj-fijo.js`, porque el servidor lee la hora del sistema operativo en el
borde —como debe ser—. La diferencia es que ahora eso solo hace falta para el recorrido completo,
no para comprobar la regla.

### H5 · El plazo se mide contra la hora del partido

Commit **«Comportamiento: el plazo de cancelación se mide contra la hora del partido (cierra H5)»**.
`sePuedeCancelar` construye el instante en que arranca el partido —su fecha a la hora en punto del
bloque— y exige 24 horas de margen contra el «ahora» que recibe.

Evidencia: la prueba de recorrido de H5 pasa sin que se le tocara la aserción, y las seis pruebas
de unidad nuevas fijan el borde por los dos lados: a las 24 horas exactas todavía se cancela, un
minuto después ya no. Se fue la última marca: **44 pruebas, 44 en verde, 0 marcas**.

El arreglo corrige los dos lados del defecto: el partido de mañana a las 8:00 ya no se cancela
gratis a las 11 de la noche, y el de hoy a las 21:00 sí se puede cancelar a las 8 de la mañana si
corresponde —antes no, aunque faltaran 13 horas—.

### H6 · La regla del bloque único vive en la base

Commit **«Comportamiento: la base no permite vender dos veces el mismo bloque (cierra H6)»**. Un
índice único parcial —`reservas_bloque_activo` sobre `(cancha, fecha, hora)` donde
`estado = 'activa'`— hace cumplir E9 en la base misma, que es el único lugar donde la garantía
alcanza a todas las instancias a la vez. Si dos peticiones pasan el chequeo al mismo tiempo, la
segunda inserción choca con el índice y la aplicación responde con el mismo mensaje de bloque
ocupado de siempre.

Evidencia: la prueba inserta directo en la base —saltándose el chequeo de la aplicación— y la
segunda reserva activa del mismo bloque se rechaza; una cancelada en ese bloque sí entra, porque
el índice solo vigila activas. Puerta: 45 pruebas, 45 en verde.

## Lo que la suite no cubre, y por qué

- **E14** (el precio queda congelado con la reserva) — comprobarlo exige cambiar la tarifa entre
  dos momentos, y la tarifa es una constante del módulo, no un dato configurable. Queda sin prueba
  mientras los precios no se puedan cambiar sin editar el código.
- **Sección 9 de la especificación** (sin control de acceso, sin edición, se admite fecha pasada)
  — son ausencias declaradas, no reglas. No se prueba lo que el negocio no pidió.
- **Sección 8** (feriados, temporada alta) — código inactivo. No describe comportamiento.
