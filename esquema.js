// Esquema de la base de datos, en un solo lugar.
//
// El CREATE TABLE estaba escrito dos veces —en el arranque del servidor y en la
// semilla de datos— y cualquier cambio de columna exigía dos ediciones. Acá está
// una vez y lo consumen los tres llamadores: el servidor, `npm run datos` y el
// ayudante de pruebas.

const DDL_RESERVAS = `
  CREATE TABLE IF NOT EXISTS reservas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cancha INTEGER NOT NULL,
    fecha TEXT NOT NULL,
    hora INTEGER NOT NULL,
    cliente TEXT NOT NULL,
    telefono TEXT,
    precio INTEGER NOT NULL,
    estado TEXT NOT NULL DEFAULT 'activa',
    creada_en TEXT NOT NULL DEFAULT (datetime('now'))
  )
`;

function asegurarEsquema(db) {
  db.exec(DDL_RESERVAS);
}

module.exports = { asegurarEsquema, DDL_RESERVAS };
