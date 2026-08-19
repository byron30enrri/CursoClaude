// Tarifas · condiciones E12, E13 de ESPECIFICACION.md
//
// Nivel: recorrido. Razón: la tarifa tiene lógica propia y merecería pruebas de
// unidad, pero no existe como función aparte —está escrita dentro del manejador
// de POST /reservas y repetida en otros dos lugares (hallazgo S3)—. Hasta que se
// pague esa deuda, la única forma de comprobarla sin tocar el código es crear la
// reserva y mirar el monto que quedó guardado.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conServidor } = require('./ayudas/servidor');

const AHORA = '2026-03-10T10:00:00';
const FECHA = '2026-03-20';

// Cada llamada usa un teléfono distinto para que ninguna reserva quede a tiro
// del descuento de cliente frecuente y contamine la tarifa.
async function precioCobrado(hora, telefono) {
  let precio;
  await conServidor(AHORA, async (app) => {
    await app.reservar({
      cancha: 1,
      fecha: FECHA,
      hora,
      cliente: 'Equipo de prueba',
      telefono,
    });
    const reserva = app.ultima();
    precio = reserva ? reserva.precio : null;
  });
  return precio;
}

// Falla si: se mueve la tarifa diurna o el inicio de la jornada.
test('el primer bloque del día, a las 8:00, se cobra a ₡15.000', async () => {
  assert.equal(await precioCobrado(8, '88110001'), 15000);
});

// Falla si: la banda diurna deja de llegar hasta las 16:00 inclusive.
test('el bloque de las 16:00, el último sin luz, se cobra a ₡15.000', async () => {
  assert.equal(await precioCobrado(16, '88110002'), 15000);
});

// Falla si: la tarifa con luz deja de empezar a las 17:00. Es el borde exacto de
// la regla: la luz se enciende a las 5 de la tarde y ese partido ya va con luz.
test('el bloque de las 17:00, el primero con luz, se cobra a ₡20.000', { todo: 'Hallazgo H1' }, async () => {
  assert.equal(await precioCobrado(17, '88110003'), 20000);
});

// Falla si: se mueve la tarifa con luz.
test('el bloque de las 18:00 se cobra a ₡20.000', async () => {
  assert.equal(await precioCobrado(18, '88110004'), 20000);
});

// Falla si: el último bloque del día deja de cobrarse con luz.
test('el último bloque del día, a las 21:00, se cobra a ₡20.000', async () => {
  assert.equal(await precioCobrado(21, '88110005'), 20000);
});
