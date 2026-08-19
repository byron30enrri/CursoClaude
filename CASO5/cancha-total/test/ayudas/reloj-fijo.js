// Congela el reloj del proceso en el instante que indique RELOJ_FIJO.
//
// Se carga con `node --require` ANTES de server.js, así que el servidor arranca
// creyendo que "ahora" es la fecha y hora que la prueba eligió. Es la única
// forma de comprobar la regla de las 24 horas sin depender de a qué hora se
// corre la suite: el código de producción lee `new Date()` directamente y no
// admite que se le inyecte un reloj (hallazgo de estructura S2).
//
// Este archivo es andamiaje de prueba: no lo carga nadie en producción.

const marca = process.env.RELOJ_FIJO;

if (marca) {
  const DateReal = Date;
  const instante = new DateReal(marca).getTime();

  if (Number.isNaN(instante)) {
    throw new Error(`RELOJ_FIJO no es una fecha válida: ${marca}`);
  }

  class DateFijo extends DateReal {
    constructor(...argumentos) {
      if (argumentos.length === 0) {
        super(instante);
      } else {
        super(...argumentos);
      }
    }

    static now() {
      return instante;
    }
  }

  globalThis.Date = DateFijo;
}
