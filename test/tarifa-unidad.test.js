// Tarifa de un bloque · condiciones E12 y E13 de ESPECIFICACION.md
//
// Nivel: unidad. Razón: la tarifa es una regla con un borde exacto —la hora en
// que se enciende la luz— y probar cada hora de la jornada levantando el
// servidor sería caro y ciego. Se pudo escribir recién cuando el cálculo salió
// del manejador de la ruta y quedó como función propia (hallazgo S3, cerrado).
//
// Las pruebas de recorrido de tarifas.test.js siguen valiendo y comprueban otra
// cosa: que el monto que se le cobra al cliente sea el que dice esta función.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calcularTarifa } = require('../precios');

// Falla si: se mueve la tarifa diurna.
test('los bloques sin luz, de 8:00 a 16:00, valen ₡15.000', () => {
  for (let hora = 8; hora <= 16; hora++) {
    assert.equal(calcularTarifa(hora), 15000, `el bloque de las ${hora}:00`);
  }
});

// Falla si: se mueve la hora en que se enciende la luz o la tarifa alta.
test('los bloques con luz, de 17:00 a 21:00, valen ₡20.000', () => {
  for (let hora = 17; hora <= 21; hora++) {
    assert.equal(calcularTarifa(hora), 20000, `el bloque de las ${hora}:00`);
  }
});

// Falla si: se corre el borde de la luz en cualquiera de las dos direcciones.
test('el borde de la luz está entre las 16:00 y las 17:00', () => {
  assert.equal(calcularTarifa(16), 15000);
  assert.equal(calcularTarifa(17), 20000);
});
