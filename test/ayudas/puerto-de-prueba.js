// Hace que el servidor escuche en el puerto que indique PUERTO_PRUEBA en vez del
// 3000 que trae escrito.
//
// Se carga con `node --require` antes de server.js e intercepta el `listen` de
// la capa de red. Hace falta porque el puerto está fijo en el código y no se
// puede configurar (hallazgo de estructura S4): sin esto, la suite no corre en
// una máquina donde el sistema de la administradora ya esté levantado, y dos
// pruebas nunca podrían correr a la vez.
//
// Este archivo es andamiaje de prueba: no lo carga nadie en producción.

const puerto = Number(process.env.PUERTO_PRUEBA);

if (puerto) {
  const net = require('node:net');
  const listenOriginal = net.Server.prototype.listen;

  net.Server.prototype.listen = function (...argumentos) {
    if (argumentos[0] === 3000) {
      argumentos[0] = puerto;
    } else if (argumentos[0] && typeof argumentos[0] === 'object' && argumentos[0].port === 3000) {
      argumentos[0] = { ...argumentos[0], port: puerto };
    }
    return listenOriginal.apply(this, argumentos);
  };
}
