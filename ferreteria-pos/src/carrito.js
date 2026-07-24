function calcularTotal(carrito) {
  let subtotal = 0;
  let descuento = 0;
  for (const item of carrito) {
    const importe = item.precio * item.cantidad;
    subtotal += importe;
    // Descuento por mayoreo: 10% sobre los productos con más de 10 unidades
    if (item.cantidad > 10) {
      descuento += importe * 0.10;
    }
  }

  const baseImponible = subtotal - descuento;
  const iva = baseImponible * 0.13;
  const total = baseImponible + iva;
  return { subtotal, descuento, iva, total };
}

module.exports = { calcularTotal };
