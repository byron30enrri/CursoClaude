// Arranca el sistema real contra una base de datos desechable, con el reloj
// congelado y en un puerto libre, y devuelve las operaciones que usa cada prueba.
//
// Por qué copia server.js a un directorio temporal: el servidor abre la base en
// `path.join(__dirname, 'reservas.db')` —ruta fija—, no exporta la app y llama a
// `listen()` al cargarse. No hay manera de apuntarlo a otra base sin editarlo, y
// editarlo está prohibido en este turno. Copiar el archivo tal cual a un
// directorio temporal deja al proceso creando su base ahí y no toca la de la
// administradora. Es un rodeo, y está anotado como hallazgo de estructura S1.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');

const RAIZ = path.join(__dirname, '..', '..');
const RELOJ = path.join(__dirname, 'reloj-fijo.js');
const PUERTO = path.join(__dirname, 'puerto-de-prueba.js');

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
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'cancha-total-prueba-'));

  // Se copian todos los módulos del proyecto, no solo server.js: el servidor
  // carga los suyos por ruta relativa y tienen que estar al lado de la copia.
  for (const archivo of fs.readdirSync(RAIZ)) {
    if (archivo.endsWith('.js')) {
      fs.copyFileSync(path.join(RAIZ, archivo), path.join(carpeta, archivo));
    }
  }

  const puerto = await puertoLibre();
  const base = `http://127.0.0.1:${puerto}`;

  const proceso = spawn(
    process.execPath,
    ['--require', RELOJ, '--require', PUERTO, path.join(carpeta, 'server.js')],
    {
      env: {
        ...process.env,
        NODE_PATH: path.join(RAIZ, 'node_modules'),
        RELOJ_FIJO: ahora,
        PUERTO_PRUEBA: String(puerto),
      },
      windowsHide: true,
    }
  );

  await esperarListo(proceso);

  const db = new Database(path.join(carpeta, 'reservas.db'));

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
    sembrar({ cancha, fecha, hora, cliente, telefono, precio, estado = 'activa' }) {
      const info = db
        .prepare(
          `INSERT INTO reservas (cancha, fecha, hora, cliente, telefono, precio, estado)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(cancha, fecha, hora, cliente, telefono, precio, estado);
      return info.lastInsertRowid;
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

    reservas() {
      return db.prepare('SELECT * FROM reservas ORDER BY id').all();
    },

    activas(cancha, fecha, hora) {
      return db
        .prepare(
          `SELECT * FROM reservas
           WHERE cancha = ? AND fecha = ? AND hora = ? AND estado = 'activa'`
        )
        .all(cancha, fecha, hora);
    },

    ultima() {
      return db.prepare('SELECT * FROM reservas ORDER BY id DESC LIMIT 1').get();
    },

    porId(id) {
      return db.prepare('SELECT * FROM reservas WHERE id = ?').get(id);
    },

    async detener() {
      db.close();
      const terminado = new Promise((resolver) => proceso.once('exit', resolver));
      proceso.kill();
      await terminado;
      try {
        fs.rmSync(carpeta, { recursive: true, force: true });
      } catch {
        // En Windows el archivo de la base puede quedar tomado un instante más;
        // es un directorio temporal y el sistema operativo lo recoge.
      }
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
