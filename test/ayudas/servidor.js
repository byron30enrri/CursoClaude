// Arranca el sistema real contra un esquema de base desechable, con el reloj
// congelado y en un puerto libre, y devuelve las operaciones que usa cada prueba.
//
// El aislamiento entre pruebas es un esquema de Postgres por prueba, creado en
// la base de DATABASE_URL_PRUEBAS (una branch aparte, nunca la de producción) y
// borrado al terminar. Cada prueba sigue sin heredar estado de ninguna otra.
//
// Lo único que queda del andamiaje viejo es congelar el reloj, porque el sistema
// lee la hora del sistema operativo en el borde y eso no se configura desde
// afuera.

const { spawn } = require('node:child_process');
const crypto = require('node:crypto');
const net = require('node:net');
const path = require('node:path');
const { crearPool } = require('../../conexion');
const { asegurarEsquema } = require('../../esquema');

const RAIZ = path.join(__dirname, '..', '..');
const RELOJ = path.join(__dirname, 'reloj-fijo.js');

function urlDePruebas() {
  const url = process.env.DATABASE_URL_PRUEBAS;
  if (!url) {
    throw new Error(
      'Falta DATABASE_URL_PRUEBAS: la suite necesita una base de Postgres ' +
      'propia (una branch de Neon aparte de producción). Definila en .env.'
    );
  }
  return url;
}

function puertoLibre() {
  return new Promise((resolver, rechazar) => {
    const sonda = net.createServer();
    sonda.once('error', rechazar);
    sonda.listen(0, '127.0.0.1', () => {
      const { port } = sonda.address();
      sonda.close(() => resolver(port));
    });
  });
}

function esperarListo(proceso) {
  return new Promise((resolver, rechazar) => {
    let salida = '';

    proceso.stdout.on('data', (dato) => {
      salida += dato.toString();
      if (salida.includes('escuchando')) {
        resolver();
      }
    });
    proceso.stderr.on('data', (dato) => {
      salida += dato.toString();
    });
    proceso.once('exit', (codigo) => {
      rechazar(new Error(`El servidor no arrancó (código ${codigo}):\n${salida}`));
    });

    const limite = setTimeout(() => {
      rechazar(new Error(`El servidor no respondió en 15 s:\n${salida}`));
    }, 15000);
    limite.unref();
  });
}

/**
 * @param {{ ahora: string }} opciones  `ahora` en formato 'AAAA-MM-DDTHH:MM:SS' (hora local).
 */
async function arrancar({ ahora }) {
  const url = urlDePruebas();
  const esquema = 'prueba_' + crypto.randomBytes(6).toString('hex');

  // El pool ya nace apuntando al esquema de esta prueba; crearlo y ponerle la
  // tabla es lo primero.
  const db = crearPool({ url, esquema });
  await db.query(`CREATE SCHEMA "${esquema}"`);
  await asegurarEsquema(db);

  const puerto = await puertoLibre();
  const base = `http://127.0.0.1:${puerto}`;

  const proceso = spawn(
    process.execPath,
    ['--require', RELOJ, path.join(RAIZ, 'server.js')],
    {
      cwd: RAIZ,
      env: {
        ...process.env,
        RELOJ_FIJO: ahora,
        DATABASE_URL: url,
        CANCHA_TOTAL_ESQUEMA: esquema,
        CANCHA_TOTAL_PUERTO: String(puerto),
      },
      windowsHide: true,
    }
  );

  await esperarListo(proceso);

  async function enviarFormulario(ruta, campos) {
    const cuerpo = new URLSearchParams();
    for (const [clave, valor] of Object.entries(campos)) {
      cuerpo.append(clave, String(valor));
    }

    const respuesta = await fetch(`${base}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: cuerpo,
    });

    return { codigo: respuesta.status, html: await respuesta.text() };
  }

  return {
    /** Inserta una reserva de partida sin pasar por la aplicación. */
    async sembrar({ cancha, fecha, hora, cliente, telefono, precio, estado = 'activa' }) {
      const { rows } = await db.query(
        `INSERT INTO reservas (cancha, fecha, hora, cliente, telefono, precio, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [cancha, fecha, hora, cliente, telefono, precio, estado]
      );
      return rows[0].id;
    },

    /** Crea una reserva por donde entra la persona: el formulario. */
    reservar(campos) {
      return enviarFormulario('/reservas', campos);
    },

    cancelar(id) {
      return enviarFormulario(`/reservas/${id}/cancelar`, {});
    },

    async ver(ruta) {
      const respuesta = await fetch(`${base}${ruta}`);
      return { codigo: respuesta.status, html: await respuesta.text() };
    },

    async reservas() {
      const { rows } = await db.query('SELECT * FROM reservas ORDER BY id');
      return rows;
    },

    async activas(cancha, fecha, hora) {
      const { rows } = await db.query(
        `SELECT * FROM reservas
         WHERE cancha = $1 AND fecha = $2 AND hora = $3 AND estado = 'activa'`,
        [cancha, fecha, hora]
      );
      return rows;
    },

    async ultima() {
      const { rows } = await db.query('SELECT * FROM reservas ORDER BY id DESC LIMIT 1');
      return rows[0];
    },

    async porId(id) {
      const { rows } = await db.query('SELECT * FROM reservas WHERE id = $1', [id]);
      return rows[0];
    },

    async detener() {
      const terminado = new Promise((resolver) => proceso.once('exit', resolver));
      proceso.kill();
      await terminado;
      await db.query(`DROP SCHEMA "${esquema}" CASCADE`);
      await db.end();
    },
  };
}

/**
 * Levanta un sistema limpio para una sola prueba y lo apaga al terminar.
 * Cada prueba crea sus datos y no hereda nada de la anterior.
 *
 * @param {string} ahora   Instante en que la prueba quiere que viva el sistema.
 * @param {(app: any) => Promise<void>} cuerpo
 */
async function conServidor(ahora, cuerpo) {
  const app = await arrancar({ ahora });
  try {
    await cuerpo(app);
  } finally {
    await app.detener();
  }
}

module.exports = { arrancar, conServidor };
