// Ocupación de los bloques · condiciones E1, E9, E10, E27, E29
//
// Nivel: recorrido. Razón: «un bloque vendido no se vuelve a vender» es la regla
// que sostiene el negocio y solo se ve cumplida de punta a punta: entra una
// segunda reserva por el formulario y el efecto observable es que no quede
// guardada.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conServidor } = require('./ayudas/servidor');

const AHORA = '2026-03-10T10:00:00';
const FECHA = '2026-03-20';

// Falla si: se deja de comprobar que el bloque esté libre antes de guardar.
test('no vende dos veces el mismo bloque de la misma cancha', async () => {
  await conServidor(AHORA, async (app) => {
    await app.reservar({ cancha: 1, fecha: FECHA, hora: 10, cliente: 'Primero', telefono: '88110011' });
    await app.reservar({ cancha: 1, fecha: FECHA, hora: 10, cliente: 'Segundo', telefono: '88110022' });

    const activas = await app.activas(1, FECHA, 10);
    assert.equal(activas.length, 1);
    assert.equal(activas[0].cliente, 'Primero');
  });
});

// Falla si: la ocupación deja de distinguir entre las dos canchas.
test('el mismo bloque en la otra cancha se vende igual', async () => {
  await conServidor(AHORA, async (app) => {
    await app.reservar({ cancha: 1, fecha: FECHA, hora: 10, cliente: 'Primero', telefono: '88110011' });
    await app.reservar({ cancha: 2, fecha: FECHA, hora: 10, cliente: 'Segundo', telefono: '88110022' });

    assert.equal((await app.activas(1, FECHA, 10)).length, 1);
    assert.equal((await app.activas(2, FECHA, 10)).length, 1);
  });
});

// Falla si: una cancelación deja el bloque marcado como ocupado.
test('después de cancelar a tiempo, el bloque se vuelve a vender', async () => {
  await conServidor(AHORA, async (app) => {
    const id = await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Primero', telefono: '88110011', precio: 15000,
    });

    await app.cancelar(id);
    await app.reservar({ cancha: 1, fecha: FECHA, hora: 10, cliente: 'Segundo', telefono: '88110022' });

    const activas = await app.activas(1, FECHA, 10);
    assert.equal(activas.length, 1);
    assert.equal(activas[0].cliente, 'Segundo');
  });
});

// Falla si: se agrega o se quita un bloque de la jornada, o cambia la hora del
// primero o del último partido.
test('la disponibilidad del día muestra los 14 bloques de cada cancha, de 8:00 a 21:00', async () => {
  await conServidor(AHORA, async (app) => {
    const { html } = await app.ver(`/?fecha=${FECHA}`);

    for (let hora = 8; hora <= 21; hora++) {
      assert.ok(html.includes(`<td>${hora}:00</td>`), `falta el bloque de las ${hora}:00`);
    }
    assert.ok(!html.includes('<td>7:00</td>'), 'no debería haber bloque a las 7:00');
    assert.ok(!html.includes('<td>22:00</td>'), 'no debería haber bloque a las 22:00');

    const bloques = html.match(/<td>\d+:00<\/td>/g) || [];
    assert.equal(bloques.length, 28, 'dos canchas por catorce bloques');
  });
});

// Falla si: la disponibilidad deja de reflejar lo que ya se vendió.
test('la disponibilidad marca ocupado el bloque vendido y libre el resto', async () => {
  await conServidor(AHORA, async (app) => {
    await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Primero', telefono: '88110011', precio: 15000,
    });

    const { html } = await app.ver('/disponibilidad/cancha1?fecha=' + FECHA);
    const ocupados = html.match(/Ocupado/g) || [];

    assert.equal(ocupados.length, 1);
    assert.ok(/<td>10:00<\/td><td[^>]*>Ocupado<\/td>/.test(html), 'el bloque de las 10:00 debe salir ocupado');
  });
});

// Falla si: una reserva cancelada vuelve a contar como ocupación.
test('una reserva cancelada no ocupa el bloque en la disponibilidad', async () => {
  await conServidor(AHORA, async (app) => {
    await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Primero', telefono: '88110011',
      precio: 15000, estado: 'cancelada',
    });

    const { html } = await app.ver('/disponibilidad/cancha1?fecha=' + FECHA);

    assert.ok(!html.includes('Ocupado'), 'ningún bloque debería figurar ocupado');
  });
});

// Falla si: se quita el índice único que hace cumplir la regla en la base.
// El chequeo de la aplicación revisa antes de guardar, pero entre el chequeo y
// la inserción hay un hueco; con varias instancias a la vez (serverless), dos
// peticiones simultáneas podían pasar el chequeo las dos. La garantía real
// tiene que vivir en la base: una segunda reserva activa del mismo bloque se
// rechaza aunque el chequeo se la haya saltado.
test('la base rechaza una segunda reserva activa del mismo bloque aunque el chequeo se salte', async () => {
  await conServidor(AHORA, async (app) => {
    await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Primero', telefono: '88110011', precio: 15000,
    });

    await assert.rejects(
      app.sembrar({
        cancha: 1, fecha: FECHA, hora: 10, cliente: 'Colado', telefono: '88110022', precio: 15000,
      }),
      /reservas_bloque_activo/
    );

    // Y una cancelada en el mismo bloque sí entra: el índice solo vigila activas.
    await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Histórico', telefono: '88110033',
      precio: 15000, estado: 'cancelada',
    });

    assert.equal((await app.activas(1, FECHA, 10)).length, 1);
  });
});
