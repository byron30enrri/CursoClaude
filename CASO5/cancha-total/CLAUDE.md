# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Sistema de reservas de **Cancha Total F5** (dos canchas de fútbol 5). Node + Express + Postgres
(Neon, cliente `pg`), vistas renderizadas en el servidor. Sin build, sin linter, sin TypeScript.
Desplegado en Vercel: `api/index.js` exporta la app y `vercel.json` enruta todo a la función.

Este repositorio vive dentro de `CASO5/` del curso pero es un repo git propio: los comandos y los
commits van desde acá, no desde la raíz del curso.

## Comandos

Antes de correr nada: copiar `.env.ejemplo` como `.env` y completar `DATABASE_URL` (producción,
endpoint *pooled* de Neon) y `DATABASE_URL_PRUEBAS` (base aparte para la suite; el ayudante crea
y borra esquemas ahí). Los scripts cargan `.env` solos con `--env-file-if-exists`. **`.env` no se
versiona.**

```bash
npm install              # única vez; el repo se entrega sin node_modules
npm start                # servidor en http://localhost:3000
npm run datos            # BORRA la tabla de reservas en DATABASE_URL y la resiembra
npm test                 # suite completa (node:test, sin framework externo), ~2 min
./verificar.sh           # la puerta: corre la suite; sale 0 si pasa, 2 si falla
```

El puerto se mueve por entorno, sin editar código: `CANCHA_TOTAL_PUERTO=3100 npm start`.
`CANCHA_TOTAL_ESQUEMA` apunta la conexión a otro esquema de Postgres (lo usa la suite).

Desplegar: `npx vercel` (preview) y `npx vercel --prod`, desde esta carpeta. `DATABASE_URL` se
configura en Vercel como variable de entorno, nunca en el código.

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

`HALLAZGOS.md` es el registro de lo que el sistema entregado no cumplía. **Hoy están los 10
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

- **`server.js`** — casi todo el sistema: las consultas, el HTML (función `layout()` con las
  plantillas de cada página) y las 7 rutas, todas async con un envoltorio que manda los errores de
  base al middleware de error. La mayoría de las reglas de negocio siguen dentro de los
  manejadores; esa es la deuda de fondo que queda.
- **`conexion.js`** — el pool de `pg` en un solo lugar (`DATABASE_URL`, TLS según el host,
  `CANCHA_TOTAL_ESQUEMA` para el search_path).
- **`esquema.js`** — el DDL una sola vez, incluido el índice único parcial
  `reservas_bloque_activo` que hace cumplir en la base que un bloque no se venda dos veces
  (con varias instancias serverless el chequeo de la aplicación no alcanza).
- **`precios.js`** — `calcularTarifa(hora)`. La llaman los tres lugares donde el negocio ve un
  precio (tabla de disponibilidad, cobro en `POST /reservas`, cotización de `GET /api/cotizar`).
  Antes estaba copiada en los tres y eso sostenía un defecto de tarifa.
- **`cancelaciones.js`** — `sePuedeCancelar(reserva, ahora)`. Recibe el instante en vez de leer el
  reloj: por eso se puede comprobar hora por hora. Producción le pasa `new Date()`.
- **`datos.js`** — semilla: borra la tabla en `DATABASE_URL` y la resiembra.
- Una sola tabla `reservas`; cancelar no borra la fila, cambia `estado` a `cancelada`. La
  ocupación se consulta siempre filtrando `estado = 'activa'`, y el conteo de frecuente también.
  `fecha` y `hora` son TEXT e INTEGER a propósito: las consultas comparan cadenas `AAAA-MM-DD`.
- El precio se **congela** en la fila al crear la reserva; la lista del día muestra ese monto
  guardado, no uno recalculado.

## Cómo funciona la suite

Dos niveles, y el nivel de cada prueba está declarado en el encabezado de su archivo con la razón:

- **Recorrido** (`*.test.js` con `conServidor`) — levantan el sistema real y verifican el efecto
  observable: la fila guardada o la página que sale. No miran la forma del código.
- **Unidad** (`tarifa-unidad.test.js`, `cancelacion-unidad.test.js`) — solo donde hay una regla con
  bordes que merece muchos casos.

Las de recorrido pasan por `conServidor(ahora, async (app) => { ... })` de `test/ayudas/servidor.js`,
que por cada prueba arranca un servidor propio en un puerto libre, apuntado a un **esquema de
Postgres desechable** (`prueba_<aleatorio>` en `DATABASE_URL_PRUEBAS`) que se borra al terminar.
Ninguna prueba hereda estado de otra. La suite tarda ~2 min porque cada consulta sale a la red.

Queda un solo andamio: `test/ayudas/reloj-fijo.js` congela el `Date` del proceso con
`node --require` antes de cargar el servidor, porque el sistema lee la hora del sistema operativo
en el borde. Por eso las pruebas de cancelación fijan el instante (`'2026-03-10T23:00:00'`) y no
dependen de a qué hora se corra la suite. Las de unidad no lo necesitan: reciben el «ahora».

Ninguna prueba puede depender del reloj real, del orden, de la red ni de otra prueba: el historial
se siembra con `app.sembrar(...)` directo en la base, y el camino de creación se ejerce con
`app.reservar(...)`.
