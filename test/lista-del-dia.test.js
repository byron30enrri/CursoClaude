// Lista de reservas del día · condiciones E28, E29, E33
//
// Nivel: recorrido. Razón: son condiciones de pantalla —qué ve la administradora
// cuando abre el día—, y solo se comprueban mirando la página que sale.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conServidor } = require('./ayudas/servidor');

const AHORA = '2026-03-10T10:00:00';
const FECHA = '2026-03-20';

// Falla si: la lista del día deja de mostrar lo que se cobró en cada reserva.
test('la lista del día muestra el monto cobrado de cada reserva', async () => {
  await conServidor(AHORA, async (app) => {
    await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Los Tigres FC', telefono: '88112233', precio: 15000,
    });
    await app.sembrar({
      cancha: 2, fecha: FECHA, hora: 19, cliente: 'Sofía Araya', telefono: '87654321', precio: 20000,
    });

    const { html } = await app.ver(`/dia/${FECHA}`);

    assert.ok(html.includes('Los Tigres FC'));
    assert.ok(html.includes('₡15.000'));
    assert.ok(html.includes('Sofía Araya'));
    assert.ok(html.includes('₡20.000'));
  });
});

// Falla si: las canceladas desaparecen de la lista o dejan de distinguirse.
test('la lista del día muestra las canceladas marcadas como canceladas', async () => {
  await conServidor(AHORA, async (app) => {
    await app.sembrar({
      cancha: 1, fecha: FECHA, hora: 10, cliente: 'Los Tigres FC', telefono: '88112233',
      precio: 15000, estado: 'cancelada',
    });

    const { html } = await app.ver(`/dia/${FECHA}`);

    assert.ok(html.includes('Los Tigres FC'));
    assert.ok(html.includes('cancelada'));
  });
});

// Falla si: un día vacío se muestra como una tabla en blanco sin explicación.
test('un día sin reservas lo dice en la lista', async () => {
  await conServidor(AHORA, async (app) => {
    const { html } = await app.ver(`/dia/${FECHA}`);

    assert.ok(html.includes('No hay reservas para esta fecha'));
  });
});
