import { ApiError } from "../middlewares/errorHandler.js";
import * as duenioRepository from "./duenioRepository.js";

export async function create({ veterinariaId, nombre, telefono, email, direccion }) {
  if (!nombre) {
    throw new ApiError(400, "El nombre del duenio es requerido");
  }
  return duenioRepository.create({ veterinariaId, nombre, telefono, email, direccion });
}

export async function search({ veterinariaId, query }) {
  return duenioRepository.search({ veterinariaId, query });
}

export async function getById({ id, veterinariaId }) {
  const duenio = await duenioRepository.findById({ id, veterinariaId });
  if (!duenio) {
    throw new ApiError(404, "Duenio no encontrado");
  }
  return duenio;
}

export async function update({ id, veterinariaId, nombre, telefono, email, direccion }) {
  if (!nombre) {
    throw new ApiError(400, "El nombre del duenio es requerido");
  }
  const duenio = await duenioRepository.update({ id, veterinariaId, nombre, telefono, email, direccion });
  if (!duenio) {
    throw new ApiError(404, "Duenio no encontrado");
  }
  return duenio;
}
