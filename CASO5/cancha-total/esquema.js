// Esquema de la base de datos, en un solo lugar.
//
// El CREATE TABLE estaba escrito dos veces —en el arranque del servidor y en la
// semilla de datos— y cualquier cambio de columna exigía dos ediciones. Acá está
// una vez y lo consumen los tres llamadores: el servidor, `npm run datos` y el
// ayudante de pruebas.
//
// `fecha` y `hora` se quedan como TEXT e INTEGER a propósito: las consultas por
// día y el conteo mensual del descuento comparan cadenas `AAAA-MM-DD`, y
// cambiar el tipo cambiaría esa semántica.

const DDL_RESERVAS = `
  CREATE TABLE IF NOT EXISTS reservas (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cancha INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    hora INTEGER NOT NULL,
    cliente TEXT NOT NULL,
    telefono TEXT,
    precio INTEGER NOT NULL,
    estado TEXT NOT NULL DEFAULT 'activa',
    creada_en TIMESTAMPTZ NOT NULL DEFAULT now()
  )
`;

// Un bloque no puede tener más de una reserva activa (condición E9). El chequeo
// de la aplicación revisa antes de guardar, pero entre el chequeo y la
// inserción hay un hueco: con varias instancias a la vez (serverless), dos
// peticiones simultáneas podían venderlo dos veces. El índice lo impide en la
// base misma, que es el único lugar donde la garantía es real.
const DDL_INDICE_BLOQUE = `
  CREATE UNIQUE INDEX IF NOT EXISTS reservas_bloque_activo
  ON reservas (cancha, fecha, hora) WHERE estado = 'activa'
`;

async function asegurarEsquema(pool) {
  await pool.query(DDL_RESERVAS);
  await pool.query(DDL_INDICE_BLOQUE);
}

module.exports = { asegurarEsquema, DDL_RESERVAS };
