// Política de cancelación · ESPECIFICACION.md, condiciones E21, E22 y E23.
//
// La regla recibe el instante en que se la evalúa en vez de mirar el reloj por
// su cuenta: así se la puede comprobar hora por hora sin depender de cuándo se
// corra la suite. Quien la llama decide qué es «ahora» —en producción,
// `new Date()`—.

const HORAS_DE_ANTICIPACION = 24;

const UN_MINUTO = 60 * 1000;
const MARGEN_MINIMO = HORAS_DE_ANTICIPACION * 60 * UN_MINUTO;

/**
 * El instante en que arranca el partido: su fecha a la hora en punto del bloque.
 *
 * @param {{ fecha: string, hora: number }} reserva
 */
function instanteDelPartido({ fecha, hora }) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio, mes - 1, dia, hora, 0, 0, 0);
}

/**
 * Se cancela hasta 24 horas antes de que empiece el partido. Con menos margen
 * no hay marcha atrás y se cobra completo; un partido que ya pasó tampoco se
 * puede cancelar, y cae solo porque su margen es negativo.
 *
 * @param {{ fecha: string, hora: number }} reserva
 * @param {Date} ahora
 */
function sePuedeCancelar(reserva, ahora) {
  const margen = instanteDelPartido(reserva).getTime() - ahora.getTime();
  return margen >= MARGEN_MINIMO;
}

module.exports = { sePuedeCancelar, instanteDelPartido, HORAS_DE_ANTICIPACION };
