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

## Pruebas en rojo que no son un problema

`HALLAZGOS.md` lista lo que el sistema entregado no cumple. Cada hallazgo tiene su prueba escrita
y marcada como fallo esperado:

```js
test('no guarda la reserva si el teléfono viene vacío', { todo: 'Hallazgo H2' }, async () => {
```

El `todo` de node:test hace que ese fallo **no** ponga la puerta en rojo, pero una regresión nueva
sí. Por eso:

- No ablandes una aserción, no borres una prueba, no ajustes un valor esperado para que pase.
- Para cerrar un hallazgo: arreglá el código, quitá **solo** la marca `{ todo: ... }` —la aserción
  no se toca— y anotá la evidencia en la sección «Cierres» de `HALLAZGOS.md`.
- El avance se mide contando marcas quitadas.

Abiertos hoy: **H2, H3** (teléfono obligatorio y de 8 dígitos), **H4** (las canceladas no deben
contar para el descuento de frecuente), **H5** (el plazo de 24 h se mide contra la hora del
partido, no contra la fecha). Estructura pendiente: **S1** (la base en ruta fija, la app no se
exporta), **S2** (el reloj no es inyectable), **S4** (puerto 3000 fijo).

## Estructura y comportamiento van en commits separados

Es la disciplina con la que se construyó el historial y conviene sostenerla: un commit que mueve
código no cambia comportamiento, y se demuestra con la puerta dando **el mismo resultado antes y
después** (mismas pruebas verdes, mismas marcas). El commit de comportamiento viene aparte y cierra
un hallazgo. Ver `git log`: así se pagó S3 y se cerró H1.

## Arquitectura

- **`server.js`** — casi todo el sistema: el esquema SQL, las consultas, el HTML (función
  `layout()` con las plantillas de cada página) y las 7 rutas. Las reglas de negocio viven dentro
  de los manejadores, no en funciones aparte; esa es la deuda de fondo del proyecto.
- **`precios.js`** — lo único extraído hasta ahora: `calcularTarifa(hora)`. La llaman los tres
  lugares donde el negocio ve un precio (tabla de disponibilidad, cobro en `POST /reservas`,
  cotización de `GET /api/cotizar`). Antes estaba copiada en los tres y eso sostenía un defecto.
- **`datos.js`** — semilla de desarrollo. Repite el esquema de `server.js` y su propio `fechaISO()`.
- **`reservas.db`** — SQLite, ignorada por git. Una sola tabla `reservas`; cancelar no borra la
  fila, cambia `estado` a `cancelada`. La ocupación de un bloque siempre se consulta filtrando
  `estado = 'activa'`.
- El precio se **congela** en la fila al crear la reserva; la lista del día muestra ese monto
  guardado, no uno recalculado.

## Cómo funciona la suite

Las pruebas son de recorrido: levantan el sistema real y verifican el efecto observable —la fila
guardada o la página que sale—, no la forma del código. `test/tarifa-unidad.test.js` es la
excepción y prueba `calcularTarifa` directo, porque es una regla con bordes.

Todo pasa por `conServidor(ahora, async (app) => { ... })` de `test/ayudas/servidor.js`, que por
cada prueba levanta un servidor propio, aislado y desechable. Tres rodeos que hay que conocer
antes de tocar nada:

1. **Copia los `.js` de la raíz a un directorio temporal** y arranca el servidor ahí, porque
   `server.js` abre la base en `__dirname/reservas.db` y no admite configuración. Consecuencia:
   **si movés módulos a un subdirectorio (`src/`), la copia no los lleva y la suite se cae** —hay
   que actualizar el bucle de copiado del ayudante.
2. **Congela el reloj** con `--require test/ayudas/reloj-fijo.js`, porque el código lee
   `new Date()` sin forma de inyectarlo. Por eso las pruebas de cancelación fijan el instante
   (`'2026-03-10T23:00:00'`) y no dependen de a qué hora se corra la suite.
3. **Redirige el `listen`** a un puerto libre con `--require test/ayudas/puerto-de-prueba.js`,
   porque el 3000 está escrito en el código.

Los tres desaparecen cuando se paguen S1, S2 y S4.

Ninguna prueba puede depender del reloj real, del orden, de la red ni de otra prueba: el historial
se siembra con `app.sembrar(...)` directo en la base, y el camino de creación se ejerce con
`app.reservar(...)`.
