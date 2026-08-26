// Conexión a la base de datos, en un solo lugar.
//
// La base es Postgres (Neon). La cadena viene de DATABASE_URL; las pruebas
// pasan la suya y un esquema propio para aislarse entre sí. Esto reemplaza al
// archivo SQLite local: en Vercel no hay disco persistente, así que la base
// tiene que vivir afuera.

const { Pool } = require('pg');

function crearPool({
  url = process.env.DATABASE_URL,
  esquema = process.env.CANCHA_TOTAL_ESQUEMA,
} = {}) {
  if (!url) {
    throw new Error(
      'Falta DATABASE_URL. Definila en .env (ver README) o en el entorno.'
    );
  }

  return new Pool({
    connectionString: url,
    // Neon exige TLS; un Postgres local no lo tiene. Se decide por el host.
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
    // El esquema por defecto es public; las pruebas apuntan cada una al suyo.
    // Requiere el endpoint directo (sin pooler), que sí acepta `options`.
    ...(esquema ? { options: `-c search_path=${esquema}` } : {}),
    max: 5,
  });
}

module.exports = { crearPool };
