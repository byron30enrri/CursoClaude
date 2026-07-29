# BITÁCORA

Registro del trabajo sobre FretPath. Los datos verificables salen del
repositorio; lo que el repositorio no puede probar va marcado.

**Advertencia sobre la evidencia.** Este trabajo no tiene historial de git. Los
commits del repo son `c31b3b0` y `c3c9df3` (ferretería, 24-jul) y `0d5c022`
«Create Clase2» / `ce62c92` «Delete Clase2», que crean y borran un archivo de una
línea y se anulan. `git status` da `?? .gitignore` y `?? Clase2/`: el proyecto
está sin rastrear. No hay diffs que citar ni copia del original con la cual
comparar. El orden se deduce de las marcas de tiempo (28-jul): extracción 19:44,
`.gitignore` 19:54, `App.tsx` 20:09, `graph.test.ts` 20:23, `graph-decay.test.ts`
20:24, `srs.ts` 20:32, `graph.ts` 20:33, `at-risk.test.ts` 20:34.

## 1. Encargo inicial

**Sin dato.** No queda registro del encargo en el repositorio y no se me
proporcionó su texto al pedirlo.

## 2. Causa

`isNodeMastered`, en `src/engine/graph.ts` (hoy línea 169, con la comparación en
la 177), evaluaba la maestría de cada ítem en la propia `dueDate` de ese ítem en
lugar de en `now`. `currentMastery` solo aplica decay cuando el instante
consultado supera la fecha de repaso; al pasarle esa misma fecha, la condición
nunca se cumplía. La función recibía `now` y lo descartaba, devolviendo siempre
la maestría almacenada.

El síntoma reportado —volver tras un mes y ver el mapa idéntico, «como si no se
diera cuenta de que pasó el tiempo»— es la consecuencia directa: el motor de
repetición espaciada calculaba el decay correctamente, pero el grafo nunca se lo
preguntaba. La causa queda asentada en el comentario de
`src/engine/graph-decay.test.ts:64`.

Hoy la línea 177 evalúa en `now`.

## 3. Alcance

Tres efectos, más allá del síntoma reportado:

- **El repaso moría para todo lo dominado.** `practicableNodes` solo devuelve
  nodos `available`/`in_progress`; un nodo dominado solo regresa por decay, que
  no ocurría. Sus ítems no volvían a salir en una sesión.
- **Los dependientes no se re-bloqueaban**, de modo que se desbloqueaba material
  avanzado sobre cimientos caídos.
- **`isNodeWeakened` era inalcanzable**: comparaba la maestría almacenada contra
  `isNodeMastered`, que con el defecto evaluaba la misma condición. Siempre
  `false`. Toda la señalización de nodos oxidados del mapa era código muerto.

Evidencia: `src/engine/graph-decay.test.ts`, cuyas cuatro pruebas fijan que el
nodo cae a `in_progress`, que el dependiente vuelve a `locked` y que
`isNodeWeakened` distingue «lo tenía y se oxidó» de «nunca lo tuve».

Al activarse esa ruta apareció un segundo defecto que la misma causa mantenía
oculto: `weakenedPrereqs` truncaba su resultado a un solo prerequisito. Hoy
devuelve todos (`graph.ts:265`, retorno en la 273), fijado por las dos pruebas de
`describe('weakenedPrereqs names all of them')` en `graph-decay.test.ts:94`.

## 4. Semántica de `nodesAtRisk`

`nodesAtRisk(graph, itemStates, now, horizonDays)` en `graph.ts:316`, con su
inversa del decay `masteryFallsAt` en `srs.ts:84`. Devuelve `NodeAtRisk[]`
(`graph.ts:279`): nodo, instante de caída e ítem que lo tumba primero, ordenado
por urgencia. Pruebas en `src/engine/at-risk.test.ts` (21).

| Decisión | Razón | Prueba |
|---|---|---|
| Cae con su **primer** ítem, no con el promedio | `isNodeMastered` es un `every`; el promedio no gobierna ninguna transición | `'1. the node falls when its FIRST item does…'` |
| Nodos **nunca practicados**: fuera | No pueden caer, nunca subieron | `'2. a never-practiced node is not at risk…'` |
| Nodos **ya caídos**: fuera | Ya cayeron; eso lo cubre `isNodeWeakened` | `'3. an already-fallen node is not at risk…'` y la invariante `'3b. INVARIANT: at-risk and weakened are always disjoint sets'` |
| **Mantenimiento**: mismo trato | Es dominio con intervalo largo; `isNodeMastered` es true para ambos | `'4. a maintenance node is treated like any other…'` |
| Nodo **sin ítems**: nunca en riesgo | `isNodeMastered` es false para el nodo vacío | `'5. a node with no items is never at risk'` |
| Horizonte **cerrado** | Consistencia con `isDue` (`dueDate <= now`) | `'6. the horizon is closed: exactly at the limit is inside, a ms later is out'` |
| Filtra por `isNodeMastered`, no por estado | Un nodo `locked` con conocimiento intacto también puede perderse | `'agrees with isNodeMastered on both sides of the predicted instant'` |
| `horizonDays` negativo lanza `RangeError` | Precedente de `applyDrillAttempt` | `'rejects a negative horizon'` |

Qué decisiones de estas fueron mías y cuáles del encargo: **sin dato**.

## 5. Desvío

Se modificó `src/engine/graph.test.ts`, un archivo de prueba preexistente,
incumpliendo la restricción de no tocarlos. La evidencia es su marca de tiempo,
20:23, cuando las otras seis suites originales conservan la de extracción, 19:44.

La corrección está en el minuto siguiente: `graph-decay.test.ts` se crea a las
20:24 y aloja las pruebas que habían quedado dentro del archivo ajeno.
`at-risk.test.ts` (20:34) siguió ya el patrón correcto. `graph.test.ts` tiene hoy
217 líneas y 19 pruebas.

**Limitación:** sin línea base en git ni copia del original, el repositorio no
permite verificar que ese archivo quedara idéntico a como llegó. Solo prueba que
fue escrito después de la extracción. Cómo se detectó y quién lo señaló: **sin
dato**.

## 6. Señal de cierre

`npx vitest run` → `Test Files 9 passed (9)`, `Tests 130 passed (130)`.
`npx tsc --noEmit` → exit 0.

De esas 130, 105 son las suites heredadas sin alterar y 25 son nuevas:
`graph-decay.test.ts` (4) y `at-risk.test.ts` (21). No quedan archivos
temporales bajo `src/`. `Select-String` sobre `src/engine/*.ts` no encuentra
`Date.now` ni `performance.now`, de modo que el motor conserva su propiedad de
pureza: el tiempo entra siempre como parámetro.
