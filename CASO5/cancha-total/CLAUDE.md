# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sistema de reservas de **Cancha Total F5** (dos canchas de fútbol 5). Node + Express +
better-sqlite3, vistas renderizadas en el servidor. Sin build, sin linter, sin TypeScript.

Este repositorio vive dentro de `CASO5/` del curso pero es un repo git propio: los comandos y los
commits van desde acá, no desde la raíz del curso.

## Comandos

```bash
npm install              # única vez; el repo se entrega sin node_modules
npm start                # servidor en http://localhost:3000
npm run datos            # BORRA reservas.db y la recrea con 10 reservas de ejemplo
npm test                 # suite completa (node:test, sin framework externo)
./verificar.sh           # la puerta: corre la suite; sale 0 si pasa, 2 si falla
```

La base y el puerto se mueven por entorno, sin editar código:

```bash
CANCHA_TOTAL_PUERTO=3100 npm start                       # si el 3000 está ocupado
CANCHA_TOTAL_DB=/tmp/prueba.db npm start                 # contra otra base
```

Una sola prueba, por archivo o por nombre:

```bash
node --test --test-reporter=spec test/cancelacion.test.js
node --test --test-reporter=spec --test-name-pattern="borde de la luz" "test/tarifa-unidad.test.js"
```

`verificar.sh` es bash: en Windows corre desde Git Bash, no desde `cmd`. El hook `Stop` de
`.claude/settings.json` lo dispara al cerrar cada turno, así que un turno no puede terminar con la
verificación en rojo.

## La regla que gobierna este repositorio

`ESPECIFICACION.md` es la fuente de verdad, no el código. Fue reconstruida con la administradora
porque el proveedor original no dejó documentación, y cada condición (E1…E34) declara su fuente:
`administradora` manda siempre; `sistema entregado` significa que ella no se pronunció y el
comportamiento actual se toma como correcto.

**Ninguna prueba se escribe mirando lo que el código devuelve.** El valor esperado sale de la
especificación. Si una prueba y el código discrepan, el que está mal es el código.

## Hallazgos: cómo se anota lo que no se arregla en el momento

`HALLAZGOS.md` es el registro de lo que el sistema entregado no cumplía. **Hoy están los 9
cerrados y la suite corre sin ninguna marca**, así que cualquier rojo de `verificar.sh` es una
regresión y hay que tratarlo como tal.

El mecanismo sigue disponible y conviene usarlo igual cuando aparezca algo nuevo que no toque
arreglar en ese turno: la prueba se escribe contra la especificación, se marca como fallo esperado
y se anota en `HALLAZGOS.md`.

```js
test('no guarda la reserva si el teléfono viene vacío', { todo: 'Hallazgo H2' }, async () => {
```

El `todo` de node:test hace que ese fallo no ponga la puerta en rojo, pero una regresión nueva sí.
Reglas que sostienen esto:

- No ablandes una aserción, no borres una prueba, no ajustes un valor esperado para que pase.
- Para cerrar un hallazgo: arreglá el código, quitá **solo** la marca `{ todo: ... }` —la aserción
  no se toca— y anotá la evidencia en la sección «Cierres» de `HALLAZGOS.md`.

## Estructura y comportamiento van en commits separados

Es la disciplina con la que se construyó todo el historial y hay que sostenerla: un commit que
mueve código no cambia comportamiento, y se demuestra con la puerta dando **el mismo resultado
antes y después** (mismas pruebas verdes, mismas marcas). El commit de comportamiento viene aparte
y cierra un hallazgo. `git log` es el ejemplo: cada arreglo tiene su commit de estructura delante.

## Arquitectura

- **`server.js`** — casi todo el sistema: el esquema SQL, las consultas, el HTML (función
  `layout()` con las plantillas de cada página) y las 7 rutas. La mayoría de las reglas de negocio
  siguen dentro de los manejadores; esa es la deuda de fondo que queda.
- **`precios.js`** — `calcularTarifa(hora)`. La llaman los tres lugares donde el negocio ve un
  precio (tabla de disponibilidad, cobro en `POST /reservas`, cotización de `GET /api/cotizar`).
  Antes estaba copiada en los tres y eso sostenía un defecto de tarifa.
- **`cancelaciones.js`** — `sePuedeCancelar(reserva, ahora)`. Recibe el instante en vez de leer el
  reloj: por eso se puede comprobar hora por hora. Producción le pasa `new Date()`.
- **`datos.js`** — semilla de desarrollo. Repite el esquema de `server.js` y su propio `fechaISO()`.
- **`reservas.db`** — SQLite, ignorada por git; la ruta sale de `CANCHA_TOTAL_DB`. Una sola tabla
  `reservas`; cancelar no borra la fila, cambia `estado` a `cancelada`. La ocupación de un bloque
  se consulta siempre filtrando `estado = 'activa'`, y el conteo de cliente frecuente también.
- El precio se **congela** en la fila al crear la reserva; la lista del día muestra ese monto
  guardado, no uno recalculado.

## Cómo funciona la suite

Dos niveles, y el nivel de cada prueba está declarado en el encabezado de su archivo con la razón:

- **Recorrido** (`*.test.js` con `conServidor`) — levantan el sistema real y verifican el efecto
  observable: la fila guardada o la página que sale. No miran la forma del código.
- **Unidad** (`tarifa-unidad.test.js`, `cancelacion-unidad.test.js`) — solo donde hay una regla con
  bordes que merece muchos casos.

Las de recorrido pasan por `conServidor(ahora, async (app) => { ... })` de `test/ayudas/servidor.js`,
que por cada prueba arranca un servidor propio apuntado a una base desechable y a un puerto libre
(`CANCHA_TOTAL_DB`, `CANCHA_TOTAL_PUERTO`). Se arranca `server.js` tal cual, sin copiarlo.

Queda un solo andamio: `test/ayudas/reloj-fijo.js` congela el `Date` del proceso con
`node --require` antes de cargar el servidor, porque el sistema lee la hora del sistema operativo
en el borde. Por eso las pruebas de cancelación fijan el instante (`'2026-03-10T23:00:00'`) y no
dependen de a qué hora se corra la suite. Las de unidad no lo necesitan: reciben el «ahora».

Ninguna prueba puede depender del reloj real, del orden, de la red ni de otra prueba: el historial
se siembra con `app.sembrar(...)` directo en la base, y el camino de creación se ejerce con
`app.reservar(...)`.
