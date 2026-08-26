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

async function asegurarEsquema(pool) {
  await pool.query(DDL_RESERVAS);
}

module.exports = { asegurarEsquema, DDL_RESERVAS };
