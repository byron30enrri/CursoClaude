// Descuento de cliente frecuente · condiciones E16, E17, E18, E19, E20
//
// Nivel: recorrido. Razón: la regla mueve dinero y tiene bordes que merecerían
// pruebas de unidad, pero el conteo vive dentro del manejador de POST /reservas
// junto con la consulta a la base (hallazgo S3). El efecto observable es el
// monto guardado en la reserva nueva.
//
// El historial se siembra directamente en la base: la prueba fija el punto de
// partida sin depender de que el camino de creación funcione bien.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conServidor } = require('./ayudas/servidor');

const AHORA = '2026-03-10T10:00:00';
const TELEFONO = '88112233';

async function historial(app, reservas) {
  for (const reserva of reservas) {
    await app.sembrar({
      cancha: 1,
      cliente: 'Los Tigres FC',
      telefono: TELEFONO,
      precio: 15000,
      hora: 10,
      estado: 'activa',
      ...reserva,
    });
  }
}

// Falla si: cambia el umbral de cuatro reservas o el 10% de descuento.
test('la cuarta reserva del mes lleva 10% de descuento', async () => {
  await conServidor(AHORA, async (app) => {
    await historial(app, [{ fecha: '2026-03-02' }, { fecha: '2026-03-03' }, { fecha: '2026-03-04' }]);

    await app.reservar({
      cancha: 1, fecha: '2026-03-20', hora: 10, cliente: 'Los Tigres FC', telefono: TELEFONO,
    });

    assert.equal((await app.ultima()).precio, 13500);
  });
});

// Falla si: el descuento se adelanta a la tercera reserva.
test('la tercera reserva del mes todavía no lleva descuento', async () => {
  await conServidor(AHORA, async (app) => {
    await historial(app, [{ fecha: '2026-03-02' }, { fecha: '2026-03-03' }]);

    await app.reservar({
      cancha: 1, fecha: '2026-03-20', hora: 10, cliente: 'Los Tigres FC', telefono: TELEFONO,
    });

    assert.equal((await app.ultima()).precio, 15000);
  });
});

// Falla si: las reservas canceladas vuelven a contar. Frecuente es el que juega,
// no el que aparta: con dos activas y una cancelada, esta es la tercera.
test('las reservas canceladas no cuentan para el descuento', async () => {
  await conServidor(AHORA, async (app) => {
    await historial(app, [
      { fecha: '2026-03-02' },
      { fecha: '2026-03-03' },
      { fecha: '2026-03-04', estado: 'cancelada' },
    ]);

    await app.reservar({
      cancha: 1, fecha: '2026-03-20', hora: 10, cliente: 'Los Tigres FC', telefono: TELEFONO,
    });

    assert.equal((await app.ultima()).precio, 15000);
  });
});

// Falla si: el conteo deja de acotarse al mes del partido.
test('el conteo es del mes del partido: lo del mes anterior no suma', async () => {
  await conServidor(AHORA, async (app) => {
    await historial(app, [{ fecha: '2026-02-02' }, { fecha: '2026-02-03' }, { fecha: '2026-02-04' }]);

    await app.reservar({
      cancha: 1, fecha: '2026-03-20', hora: 10, cliente: 'Los Tigres FC', telefono: TELEFONO,
    });

    assert.equal((await app.ultima()).precio, 15000);
  });
});

// Falla si: el cliente se deja de identificar por su teléfono.
test('el conteo es por teléfono: las reservas de otro cliente no suman', async () => {
  await conServidor(AHORA, async (app) => {
    await historial(app, [
      { fecha: '2026-03-02', telefono: '87000001' },
      { fecha: '2026-03-03', telefono: '87000001' },
      { fecha: '2026-03-04', telefono: '87000001' },
    ]);

    await app.reservar({
      cancha: 1, fecha: '2026-03-20', hora: 10, cliente: 'Los Tigres FC', telefono: TELEFONO,
    });

    assert.equal((await app.ultima()).precio, 15000);
  });
});

// Falla si: el descuento deja de aplicarse sobre la tarifa del bloque y pasa a
// aplicarse sobre un monto fijo.
test('el descuento se calcula sobre la tarifa con luz cuando el partido es de noche', async () => {
  await conServidor(AHORA, async (app) => {
    await historial(app, [{ fecha: '2026-03-02' }, { fecha: '2026-03-03' }, { fecha: '2026-03-04' }]);

    await app.reservar({
      cancha: 1, fecha: '2026-03-20', hora: 19, cliente: 'Los Tigres FC', telefono: TELEFONO,
    });

    assert.equal((await app.ultima()).precio, 18000);
  });
});
