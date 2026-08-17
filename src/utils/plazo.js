export function calcularFechaVencimiento(fechaAplicacion, plazoCantidad, plazoUnidad) {
  const fecha = new Date(`${fechaAplicacion}T00:00:00Z`);
  switch (plazoUnidad) {
    case "dia":
      fecha.setUTCDate(fecha.getUTCDate() + plazoCantidad);
      break;
    case "semana":
      fecha.setUTCDate(fecha.getUTCDate() + plazoCantidad * 7);
      break;
    case "mes":
      fecha.setUTCMonth(fecha.getUTCMonth() + plazoCantidad);
      break;
    case "anio":
      fecha.setUTCFullYear(fecha.getUTCFullYear() + plazoCantidad);
      break;
    default:
      throw new Error(`Unidad de plazo invalida: ${plazoUnidad}`);
  }
  return fecha.toISOString().slice(0, 10);
}
