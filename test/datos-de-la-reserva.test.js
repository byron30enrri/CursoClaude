// Datos obligatorios de una reserva · condiciones E2, E3, E4, E5, E6
//
// Nivel: recorrido. Razón: la validación describe qué entra y qué no entra al
// sistema, y el efecto observable es que la reserva quede guardada o no. Se
// comprueba contra la base, no contra el mensaje en pantalla, para que siga
// valiendo cuando cambie la redacción de los errores.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { conServidor } = require('./ayudas/servidor');

const AHORA = '2026-03-10T10:00:00';
const FECHA = '2026-03-20';

const VALIDA = {
  cancha: 1,
  fecha: FECHA,
  hora: 10,
  cliente: 'Los Tigres FC',
  telefono: '88112233',
};

async function intentarReserva(cambios) {
  let guardadas;
  await conServidor(AHORA, async (app) => {
    await app.reservar({ ...VALIDA, ...cambios });
    guardadas = app.reservas();
  });
  return guardadas;
}

// Falla si: se deja de exigir el nombre del cliente.
test('no guarda la reserva si falta el nombre del cliente', async () => {
  assert.deepEqual(await intentarReserva({ cliente: '' }), []);
});

// Falla si: se acepta una cancha que no existe.
test('no guarda la reserva si la cancha no es 1 ni 2', async () => {
  assert.deepEqual(await intentarReserva({ cancha: 3 }), []);
});

// Falla si: se abre la jornada antes de las 8:00.
test('no guarda la reserva en un bloque anterior a las 8:00', async () => {
  assert.deepEqual(await intentarReserva({ hora: 7 }), []);
});

// Falla si: se acepta un bloque que empiece después de las 21:00.
test('no guarda la reserva en un bloque posterior a las 21:00', async () => {
  assert.deepEqual(await intentarReserva({ hora: 22 }), []);
});

// Falla si: el teléfono deja de ser obligatorio. Sin teléfono no hay forma de
// ubicar al cliente ni de reconocerlo como frecuente.
test('no guarda la reserva si el teléfono viene vacío', { todo: 'Hallazgo H2' }, async () => {
  assert.deepEqual(await intentarReserva({ telefono: '' }), []);
});

// Falla si: se deja de exigir que el teléfono sean 8 dígitos.
test('no guarda la reserva si el teléfono no son 8 dígitos', { todo: 'Hallazgo H3' }, async () => {
  assert.deepEqual(await intentarReserva({ telefono: '8811223' }), [], 'siete dígitos');
  assert.deepEqual(await intentarReserva({ telefono: '881122334' }), [], 'nueve dígitos');
  assert.deepEqual(await intentarReserva({ telefono: 'no-es-un-teléfono' }), [], 'texto');
});

// Falla si: se pierde alguno de los datos de la reserva al guardarla.
test('guarda la reserva con cancha, fecha, hora, cliente y teléfono', async () => {
  const guardadas = await intentarReserva({});

  assert.equal(guardadas.length, 1);
  assert.equal(guardadas[0].cancha, 1);
  assert.equal(guardadas[0].fecha, FECHA);
  assert.equal(guardadas[0].hora, 10);
  assert.equal(guardadas[0].cliente, 'Los Tigres FC');
  assert.equal(guardadas[0].telefono, '88112233');
  assert.equal(guardadas[0].estado, 'activa');
});
