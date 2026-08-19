// Plazo de cancelación · condiciones E21, E22 y E23 de ESPECIFICACION.md
//
// Nivel: unidad. Razón: la regla tiene un borde exacto —24 horas antes del
// inicio del partido— y comprobarlo minuto a minuto levantando el servidor sería
// caro y ciego. Se pudo escribir recién cuando la regla salió del manejador de la
// ruta y pasó a recibir el instante como parámetro (hallazgo S2, cerrado).
//
// Ninguna de estas pruebas mira el reloj: el «ahora» se lo pasa la prueba.
//
// Las pruebas de recorrido de cancelacion.test.js siguen valiendo y comprueban
// otra cosa: que cancelar cambie de verdad el estado de la reserva.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sePuedeCancelar } = require('../cancelaciones');

const PARTIDO = { fecha: '2026-03-11', hora: 8 };

// Falla si: se acorta el plazo de 24 horas.
test('se cancela con más de 24 horas de anticipación', () => {
  assert.equal(sePuedeCancelar(PARTIDO, new Date(2026, 2, 9, 8, 0)), true);
});

// Falla si: se corre el borde. A las 24 horas exactas todavía se puede.
test('se cancela justo a las 24 horas de anticipación', () => {
  assert.equal(sePuedeCancelar(PARTIDO, new Date(2026, 2, 10, 8, 0)), true);
});

// Falla si: el plazo deja de medirse contra la hora del partido. Un minuto
// después del borde ya no hay marcha atrás.
test('no se cancela un minuto después del borde de las 24 horas', () => {
  assert.equal(sePuedeCancelar(PARTIDO, new Date(2026, 2, 10, 8, 1)), false);
});

// Falla si: se vuelve a comparar solo la fecha. Es el caso de la administradora:
// el partido es mañana a las 8 y ya son las 11 de la noche.
test('no se cancela un partido de mañana a las 8:00 si ya son las 23:00', () => {
  assert.equal(sePuedeCancelar(PARTIDO, new Date(2026, 2, 10, 23, 0)), false);
});

// Falla si: se permite cancelar hacia atrás un partido ya jugado.
test('no se cancela un partido que ya pasó', () => {
  assert.equal(sePuedeCancelar(PARTIDO, new Date(2026, 2, 12, 10, 0)), false);
});

// Falla si: el plazo se mide contra el día del partido y no contra su bloque.
// Dos partidos del mismo día, evaluados en el mismo instante, dan distinto.
test('dos bloques del mismo día no se cancelan igual', () => {
  const ahora = new Date(2026, 2, 10, 9, 30);

  assert.equal(sePuedeCancelar({ fecha: '2026-03-11', hora: 8 }, ahora), false, 'faltan 22,5 h');
  assert.equal(sePuedeCancelar({ fecha: '2026-03-11', hora: 21 }, ahora), true, 'faltan 35,5 h');
});
