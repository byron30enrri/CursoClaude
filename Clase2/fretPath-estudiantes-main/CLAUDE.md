# CLAUDE.md

Guía para Claude Code (claude.ai/code) al trabajar en este repositorio.

Escrita en español porque así se conduce el trabajo aquí. El código, sus
comentarios y sus pruebas están en inglés — **manténgalo así**: no traduzca
identificadores, docstrings ni mensajes de error al añadir código.

---

## Qué es FretPath

Aplicación de práctica de guitarra guiada por un árbol de habilidades. El
usuario elige una meta y la app decide **qué** estudiar a continuación (un grafo
dirigido acíclico de habilidades) y **cuándo** repasarlo (un motor de repetición
espaciada). El camino incluido es *Metal*, con 42 nodos.

No hay backend ni cuenta de usuario: el progreso vive en IndexedDB (Dexie) y
funciona sin conexión.

Cerca de 5.800 líneas en 38 archivos. React 19 + Vite 6 + TypeScript estricto +
Tailwind 4 + Dexie, empaquetada como PWA.

---

## Comandos

Ejecutar desde esta carpeta (`Clase2/fretPath-estudiantes-main/`):

```bash
npm install        # 401 paquetes; no hay node_modules en el repo
npm run dev        # servidor de desarrollo (5173, o el siguiente libre)
npm test           # vitest run — toda la suite
npm run build      # tsc --noEmit && vite build
```

Para una sola suite: `npx vitest run src/engine/at-risk.test.ts`.
Para solo tipos: `npx tsc --noEmit`.

Dos páginas: `/` es la landing de marketing, `/app.html` es la app (servida como
`/app` en producción vía `cleanUrls` de Vercel).

---

## Arquitectura

| Carpeta | Qué hay |
|---|---|
| `src/engine/` | El motor: grafo de habilidades, repetición espaciada, armado de sesión, rachas |
| `src/data/` | Cargador de contenido y los JSON del camino de Metal |
| `src/db/` | Persistencia sobre Dexie (IndexedDB) |
| `src/sync/` | Núcleo de resolución de conflictos para sincronización entre dispositivos |
| `src/audio/` | Metrónomo y generación de tonos |
| `src/components/` | Interfaz en React |

**El motor es la IP portable.** Es puro y determinista: no hace E/S, no llama al
reloj del sistema — el tiempo siempre entra como parámetro. Debe poder correr
sin cambios en una futura app React Native. Por eso se puede probar.

Piezas clave:

- `engine/srs.ts` — SM-2 modificado. La maestría es **derivada**, no acumulada:
  `round(100 × bestBpm / targetBpm)`. Una pasada limpia a tempo objetivo domina
  el ítem; no hay que repetirlo cuatro veces.
- `engine/graph.ts` — valida el DAG (Kahn), deriva el estado de cada nodo,
  responde las consultas de navegación del mapa.
- `engine/session.ts` — arma la sesión por presupuesto de tiempo con mezcla
  70 % repaso / 20 % *stretch* / 10 % material nuevo.
- `data/loader.ts` — valida el contenido al arrancar y **falla ruidosamente**:
  mejor reventar al inicio que a mitad de un drill.
- `sync/merge.ts` — orden total sobre estados de ítem; conmutativo, asociativo e
  idempotente. La implementación SQL de `push_item_states` debe coincidir con
  este archivo.

---

## Cómo debería funcionar FretPath

Comportamiento esperado del motor según el equipo de producto. **No es
documentación del código**: es la intención contra la que se contrasta el
código. Donde ambos discrepen, es un defecto hasta que alguien decida lo
contrario.

- **El mapa de habilidades.** Las habilidades forman un grafo dirigido: cada
  nodo tiene prerequisitos y permanece bloqueado hasta que esos prerequisitos
  estén dominados. Cada nodo agrupa varios ítems de práctica.

- **Cómo se gana el dominio.** Un ítem se domina cuando su maestría alcanza 80
  sobre 100. Un nodo está dominado cuando **todos** sus ítems lo están.

- **El dominio se pierde solo.** Es la premisa del producto, no un detalle de
  implementación: si un ítem pasa su fecha de repaso y el usuario no lo
  practica, su maestría cae alrededor de un 3 % por cada día de atraso. Un nodo
  que lleva semanas sin tocarse no debería seguir contando como dominado.

- **Lo que se oxidó vuelve a pedir trabajo.** Cuando un nodo que el usuario ya
  había ganado cae por debajo del umbral, el mapa lo marca como oxidado y los
  nodos que dependen de él vuelven a quedar bloqueados hasta refrescarlo. Al
  abrir un nodo bloqueado, el mapa indica qué prerequisitos hay que volver a
  practicar.

- **El aviso anticipado.** El producto avisaba tarde: el usuario se enteraba de
  que algo se le había caído al abrir el mapa, cuando ya estaba caído. La
  intención era avisar antes — «esto se le va a caer esta semana, practíquelo».
  Ya está construido en el motor (`nodesAtRisk`), **sin superficie de interfaz
  todavía**.

---

## Restricciones al trabajar aquí

Son duras. Respetarlas no es opcional.

1. **No modifique los archivos de prueba existentes.** Las suites que ya están
   en el repo son la referencia heredada. Añada pruebas en archivos **nuevos**
   (`vitest` recoge cualquier `src/**/*.test.ts`). Añadir un `it()` dentro de un
   `describe` existente ya cuenta como modificar el archivo.

2. **No consulte ni intervenga el sitio en producción.** Todo el trabajo va
   contra `localhost`. El `vite.config.ts` menciona Vercel; no lo contacte.

3. **El motor es puro y determinista.** No llama al reloj del sistema por su
   cuenta: el tiempo entra siempre como parámetro. Su código nuevo y sus pruebas
   tienen que respetar esa propiedad — nada de `Date.now()` ni
   `performance.now()` bajo `src/engine/`, y las pruebas fijan un `T0` constante.
   Cualquier salida en lista debe tener orden total y determinista.

Convenciones que se derivan de la 3ª y conviene mantener:

- Errores de argumento → `RangeError` con el valor recibido en el mensaje
  (precedente: `applyDrillAttempt`, `nodesAtRisk`).
- Los bordes temporales son **cerrados**: `isDue` es `dueDate <= now`,
  `nodesAtRisk` incluye el cruce exacto en el horizonte.
- Las consultas del grafo no conocen el `path`; quien llame filtra por camino si
  lo necesita.

---

## Cómo analizar este proyecto

Lo aprendido en la primera pasada, para no repetirla:

**Las pruebas en verde no significan que funcione.** Se encontraron dos defectos
reales con las 105 pruebas heredadas al 100 % en verde y `tsc` limpio. Ambos
vivían en la **frontera entre módulos**, no dentro de ninguno: el decay estaba
bien probado en `srs.test.ts`, el grafo bien probado en `graph.test.ts`, y nadie
probó que el segundo consultara al primero. Al auditar, mire los cruces.

**Levante la app, no solo la suite.** El segundo defecto solo se hizo visible al
ejecutar la interfaz: era código muerto inalcanzable mientras el primero
existiera. Receta que funciona (no hay `chromium-cli` en esta máquina):

```bash
npm run dev                       # anote el puerto que reporta
# Playwright instalado en el scratchpad, canal msedge para no bajar Chromium:
#   const browser = await chromium.launch({ channel: 'msedge' })
```

Para simular el paso del tiempo, siembre IndexedDB desde `page.evaluate` sobre
la base `fretpath`, almacén `itemStates` (clave `itemId`), con `dueDate` y
`lastReviewed` en el pasado; recargue. El perfil de Playwright es desechable, así
que no toca el navegador real del usuario. Cada nodo del mapa lleva
`id="skillnode-N05"` para poder apuntarlo.

**Verifique contra el sistema, no contra sí mismo.** Una predicción que solo
concuerda con su propia aritmética no prueba nada. Las pruebas útiles atan el
código nuevo a la función que de verdad decide (p. ej. `masteryFallsAt`
comprobado con `currentMastery`, y `nodesAtRisk` con `isNodeMastered` a ambos
lados del instante predicho).

**Contraste con contenido real.** `loadMetalContent()` da los 42 nodos y 129
ítems auténticos. Una función que sobre datos reales devuelve todo o nada suele
estar mal aunque pase los casos sintéticos.

---

## Estado actual

Dos defectos corregidos y una función construida. `130 pruebas en verde`, `tsc`
limpio.

1. **El decay no llegaba al grafo.** `isNodeMastered` evaluaba la maestría en la
   propia `dueDate` de cada ítem —nunca vencida por construcción— así que
   ignoraba su parámetro `now` y devolvía siempre la maestría almacenada.
   Consecuencia: un nodo dominado no volvía nunca a rotación y el repaso
   espaciado moría en silencio. Regresión en `engine/graph-decay.test.ts`.

2. **`weakenedPrereqs` truncaba a uno.** Devolvía `rotted.slice(0, 1)` con un
   comentario que alegaba una limitación de espacio inexistente: los dos
   renderizadores del mapa ya unían con comas. El usuario refrescaba el único
   prerequisito que le nombraban, el nodo seguía bloqueado, y tenía que
   descubrir el resto de uno en uno. 19 nodos tienen 2 prerequisitos y 2 tienen 3.

3. **`nodesAtRisk(graph, itemStates, now, horizonDays)`** — el aviso anticipado,
   en `engine/graph.ts`, con su inversa del decay `masteryFallsAt` en
   `engine/srs.ts`. Devuelve `NodeAtRisk[]` (`node`, `fallsAt`, `itemId`)
   ordenado por urgencia. Decisiones de diseño documentadas en el docstring de la
   función; en resumen: cae con su **primer** ítem (porque `isNodeMastered` es un
   `every`), y el filtro por `isNodeMastered` excluye de una sola vez los nodos
   nunca practicados, los ya caídos y los vacíos, mientras trata `maintenance`
   igual que `mastered`. Es disjunto de `isNodeWeakened` por construcción.
   Pruebas en `engine/at-risk.test.ts`.

**Pendiente:** la superficie de interfaz del aviso anticipado. `NodeAtRisk` ya
lleva el `fallsAt` que hace falta para escribir «se le cae en 2 días».

---

## Control de versiones

Este proyecto **no tiene repositorio git propio**. Está anidado dentro del repo
del curso (`CursoClaude/`), donde figura como carpeta sin rastrear.

El `.gitignore` de esta carpeta lo añadí yo — el proyecto llegó sin ninguno, y
un `npm install` metía **11.208 rutas de `node_modules`** en `git status`, que
pasaba de 52 archivos a más de 11.000. Ignora `node_modules/`, `dist/`,
`dev-dist/`, logs, y basura de editor y sistema operativo (`.DS_Store`,
`.vscode/`, `.idea/`). Hay además un `.gitignore` de red de seguridad en la raíz
del repo del curso para que no se repita en otras clases.

Si vuelve a aparecer un `git status` con miles de archivos, la causa es esa: un
`npm install` en una carpeta sin `.gitignore`. No hace falta `git rm --cached`
mientras nada haya llegado al índice.
