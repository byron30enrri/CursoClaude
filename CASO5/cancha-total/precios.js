// Tarifas de los bloques · ESPECIFICACION.md, condiciones E12 y E13.
//
// La tarifa vivía escrita tres veces dentro de server.js —en la tabla de
// disponibilidad, en el cobro de la reserva y en el precio estimado del
// formulario—, así que cambiarla exigía tres ediciones y cualquiera de las tres
// se podía olvidar. Acá está una sola vez.

const TARIFA_DIURNA = 15000;
const TARIFA_CON_LUZ = 20000;

// A esta hora se enciende la luz y empieza a cobrarse la tarifa alta: las 5 de
// la tarde. El partido de las 17:00 ya se juega con luz y se cobra como tal.
const HORA_EN_QUE_SE_ENCIENDE_LA_LUZ = 17;

function calcularTarifa(hora) {
  return hora >= HORA_EN_QUE_SE_ENCIENDE_LA_LUZ ? TARIFA_CON_LUZ : TARIFA_DIURNA;
}

module.exports = {
  calcularTarifa,
  TARIFA_DIURNA,
  TARIFA_CON_LUZ,
  HORA_EN_QUE_SE_ENCIENDE_LA_LUZ,
};
