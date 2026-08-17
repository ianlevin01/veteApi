import { ApiError } from "../middlewares/errorHandler.js";
import * as recordatorioItemRepository from "./recordatorioItemRepository.js";

export const TIPOS_VALIDOS = ["vacuna", "medicamento"];
export const UNIDADES_VALIDAS = ["dia", "semana", "mes", "anio"];

function sanitize(row) {
  return {
    id: row.id,
    tipo: row.tipo,
    nombre: row.nombre,
    plazoCantidad: row.plazo_cantidad,
    plazoUnidad: row.plazo_unidad,
    activo: row.activo,
    createdAt: row.created_at,
  };
}

function validarCampos({ nombre, plazoCantidad, plazoUnidad }) {
  if (!nombre) {
    throw new ApiError(400, "El nombre es requerido");
  }
  if (!Number.isInteger(plazoCantidad) || plazoCantidad <= 0) {
    throw new ApiError(400, "El plazo por defecto debe ser un numero entero mayor a 0");
  }
  if (!UNIDADES_VALIDAS.includes(plazoUnidad)) {
    throw new ApiError(400, `Unidad de plazo invalida, debe ser: ${UNIDADES_VALIDAS.join(", ")}`);
  }
}

export async function create({ veterinariaId, tipo, nombre, plazoCantidad, plazoUnidad }) {
  if (!TIPOS_VALIDOS.includes(tipo)) {
    throw new ApiError(400, `Tipo invalido, debe ser: ${TIPOS_VALIDOS.join(", ")}`);
  }
  validarCampos({ nombre, plazoCantidad, plazoUnidad });
  const row = await recordatorioItemRepository.create({ veterinariaId, tipo, nombre, plazoCantidad, plazoUnidad });
  return sanitize(row);
}

export async function search({ veterinariaId, tipo, query, soloActivos }) {
  if (tipo && !TIPOS_VALIDOS.includes(tipo)) {
    throw new ApiError(400, `Tipo invalido, debe ser: ${TIPOS_VALIDOS.join(", ")}`);
  }
  const rows = await recordatorioItemRepository.search({ veterinariaId, tipo, query, soloActivos });
  return rows.map(sanitize);
}

export async function getById({ id, veterinariaId }) {
  const item = await recordatorioItemRepository.findById({ id, veterinariaId });
  if (!item) {
    throw new ApiError(404, "Item de recordatorio no encontrado");
  }
  return sanitize(item);
}

export async function update({ id, veterinariaId, nombre, plazoCantidad, plazoUnidad, activo }) {
  validarCampos({ nombre, plazoCantidad, plazoUnidad });
  const row = await recordatorioItemRepository.update({
    id,
    veterinariaId,
    nombre,
    plazoCantidad,
    plazoUnidad,
    activo: activo ?? true,
  });
  if (!row) {
    throw new ApiError(404, "Item de recordatorio no encontrado");
  }
  return sanitize(row);
}
