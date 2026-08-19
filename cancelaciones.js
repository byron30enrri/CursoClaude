// Política de cancelación · ESPECIFICACION.md, condiciones E21, E22 y E23.
//
// La regla recibe el instante en que se la evalúa en vez de mirar el reloj por
// su cuenta: así se la puede comprobar hora por hora sin depender de cuándo se
// corra la suite. Quien la llama decide qué es «ahora» —en producción,
// `new Date()`—.

const HORAS_DE_ANTICIPACION = 24;

function comoFechaISO(instante) {
  const mes = String(instante.getMonth() + 1).padStart(2, '0');
  const dia = String(instante.getDate()).padStart(2, '0');
  return `${instante.getFullYear()}-${mes}-${dia}`;
}

/**
 * @param {{ fecha: string, hora: number }} reserva
 * @param {Date} ahora
 */
function sePuedeCancelar(reserva, ahora) {
  return reserva.fecha > comoFechaISO(ahora);
}

module.exports = { sePuedeCancelar, HORAS_DE_ANTICIPACION };
