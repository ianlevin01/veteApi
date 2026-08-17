import { ApiError } from "../middlewares/errorHandler.js";
import * as alertaRepository from "./alertaRepository.js";
import * as pacienteRepository from "../pacientes/pacienteRepository.js";

function sanitize(row) {
  return {
    id: row.id,
    descripcion: row.descripcion,
    createdAt: row.created_at,
    paciente: { id: row.paciente_id, nombre: row.paciente_nombre, duenioNombre: row.duenio_nombre },
  };
}

async function assertPacienteExiste({ pacienteId, veterinariaId }) {
  const existe = await pacienteRepository.belongsToVeterinaria({ id: pacienteId, veterinariaId });
  if (!existe) {
    throw new ApiError(404, "Paciente no encontrado");
  }
}

export async function create({ veterinariaId, pacienteId, usuarioId, descripcion }) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  if (!descripcion) {
    throw new ApiError(400, "La descripcion de la alerta es requerida");
  }
  const row = await alertaRepository.create({ veterinariaId, pacienteId, usuarioId, descripcion });
  return sanitize(row);
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  const rows = await alertaRepository.listByPaciente({ veterinariaId, pacienteId });
  return rows.map(sanitize);
}

export async function update({ id, veterinariaId, descripcion }) {
  if (!descripcion) {
    throw new ApiError(400, "La descripcion de la alerta es requerida");
  }
  const row = await alertaRepository.update({ id, veterinariaId, descripcion });
  if (!row) {
    throw new ApiError(404, "Alerta no encontrada");
  }
  return sanitize(row);
}

export async function remove({ id, veterinariaId }) {
  const eliminada = await alertaRepository.remove({ id, veterinariaId });
  if (!eliminada) {
    throw new ApiError(404, "Alerta no encontrada");
  }
}
