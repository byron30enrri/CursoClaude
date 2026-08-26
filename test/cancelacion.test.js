// Cancelación · condiciones E21, E22, E23, E24, E25, E26
//
// Nivel: recorrido. Razón: el plazo se mide entre dos instantes —el de ahora y
// el del partido— y el efecto observable es el estado de la reserva. La regla no
// existe como función aparte: está dentro del manejador de la cancelación.
//
// Cada prueba fija el instante en que vive el sistema con el reloj congelado del
// ayudante, así que el resultado no depende de a qué hora se corra la suite.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conServidor } = require('./ayudas/servidor');

async function partido(app, { fecha, hora }) {
  return await app.sembrar({
    cancha: 1, fecha, hora, cliente: 'Los Tigres FC', telefono: '88112233', precio: 15000,
  });
}

// Falla si: se deja de permitir la cancelación con holgura.
test('cancela un partido que falta más de 24 horas', async () => {
  await conServidor('2026-03-10T10:00:00', async (app) => {
    const id = await partido(app, { fecha: '2026-03-12', hora: 8 });

    await app.cancelar(id);

    assert.equal((await app.porId(id)).estado, 'cancelada');
  });
});

// Falla si: se corre el plazo de 24 horas. Es el borde exacto: faltan
// exactamente 24 horas y todavía se puede cancelar.
test('cancela un partido que falta exactamente 24 horas', async () => {
  await conServidor('2026-03-10T08:00:00', async (app) => {
    const id = await partido(app, { fecha: '2026-03-11', hora: 8 });

    await app.cancelar(id);

    assert.equal((await app.porId(id)).estado, 'cancelada');
  });
});

// Falla si: el plazo se mide contra el día del partido en vez de contra su hora.
// Son las 11 de la noche y el partido es mañana a las 8: faltan 9 horas.
test('no cancela un partido de mañana temprano si ya es de noche', async () => {
  await conServidor('2026-03-10T23:00:00', async (app) => {
    const id = await partido(app, { fecha: '2026-03-11', hora: 8 });

    await app.cancelar(id);

    assert.equal((await app.porId(id)).estado, 'activa');
  });
});

// Falla si: se permite cancelar el mismo día del partido, donde nunca quedan
// 24 horas de margen.
test('no cancela un partido del mismo día', async () => {
  await conServidor('2026-03-10T10:00:00', async (app) => {
    const id = await partido(app, { fecha: '2026-03-10', hora: 21 });

    await app.cancelar(id);

    assert.equal((await app.porId(id)).estado, 'activa');
  });
});

// Falla si: se permite cancelar hacia atrás un partido que ya se jugó.
test('no cancela un partido que ya pasó', async () => {
  await conServidor('2026-03-10T10:00:00', async (app) => {
    const id = await partido(app, { fecha: '2026-03-09', hora: 20 });

    await app.cancelar(id);

    assert.equal((await app.porId(id)).estado, 'activa');
  });
});

// Falla si: cancelar dos veces deja de ser inocuo.
test('cancelar una reserva ya cancelada no cambia nada', async () => {
  await conServidor('2026-03-10T10:00:00', async (app) => {
    const id = await app.sembrar({
      cancha: 1, fecha: '2026-03-12', hora: 8, cliente: 'Los Tigres FC',
      telefono: '88112233', precio: 15000, estado: 'cancelada',
    });

    const { html } = await app.cancelar(id);

    assert.equal((await app.porId(id)).estado, 'cancelada');
    assert.ok(html.includes('ya estaba cancelada'));
  });
});

// Falla si: cancelar un identificador inexistente deja de avisar.
test('avisa cuando se intenta cancelar una reserva que no existe', async () => {
  await conServidor('2026-03-10T10:00:00', async (app) => {
    const { html } = await app.cancelar(9999);

    assert.ok(html.includes('No existe la reserva'));
    assert.deepEqual(await app.reservas(), []);
  });
});

// Falla si: cancelar borra la fila en vez de marcarla.
test('cancelar no borra la reserva: queda en el historial marcada como cancelada', async () => {
  await conServidor('2026-03-10T10:00:00', async (app) => {
    const id = await partido(app, { fecha: '2026-03-12', hora: 8 });

    await app.cancelar(id);

    const guardadas = await app.reservas();
    assert.equal(guardadas.length, 1);
    assert.equal(guardadas[0].id, id);
    assert.equal(guardadas[0].estado, 'cancelada');
  });
});
