import { ApiError } from "../middlewares/errorHandler.js";
import * as pacienteRepository from "./pacienteRepository.js";
import * as duenioRepository from "../duenios/duenioRepository.js";

const ESPECIES_VALIDAS = ["Perro", "Gato", "Ave", "Otro"];

function sanitize(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    especie: row.especie,
    raza: row.raza,
    sexo: row.sexo,
    fechaNacimiento: row.fecha_nacimiento,
    peso: row.peso,
    color: row.color,
    esterilizado: row.esterilizado,
    microchip: row.microchip,
    activo: row.activo,
    createdAt: row.created_at,
    duenio: {
      id: row.duenio_id,
      nombre: row.duenio_nombre,
      telefono: row.duenio_telefono,
      email: row.duenio_email,
      direccion: row.duenio_direccion,
    },
  };
}

async function resolveDuenioId({ veterinariaId, duenioId, duenioNuevo }) {
  if (duenioId) {
    const duenio = await duenioRepository.findById({ id: duenioId, veterinariaId });
    if (!duenio) {
      throw new ApiError(404, "Duenio no encontrado");
    }
    return duenio.id;
  }

  if (!duenioNuevo?.nombre) {
    throw new ApiError(400, "Falta el duenio: elegi uno existente o cargá sus datos");
  }

  const creado = await duenioRepository.create({ veterinariaId, ...duenioNuevo });
  return creado.id;
}

function validatePacienteBase({ nombre, especie }) {
  if (!nombre) {
    throw new ApiError(400, "El nombre de la mascota es requerido");
  }
  if (!especie || !ESPECIES_VALIDAS.includes(especie)) {
    throw new ApiError(400, `La especie debe ser una de: ${ESPECIES_VALIDAS.join(", ")}`);
  }
}

export async function create({ veterinariaId, duenioId, duenioNuevo, ...pacienteData }) {
  validatePacienteBase(pacienteData);
  const resolvedDuenioId = await resolveDuenioId({ veterinariaId, duenioId, duenioNuevo });
  const row = await pacienteRepository.create({ veterinariaId, duenioId: resolvedDuenioId, ...pacienteData });
  return sanitize(row);
}

export async function search({ veterinariaId, query }) {
  const rows = await pacienteRepository.search({ veterinariaId, query });
  return rows.map(sanitize);
}

export async function getById({ id, veterinariaId }) {
  const row = await pacienteRepository.findById({ id, veterinariaId });
  if (!row) {
    throw new ApiError(404, "Paciente no encontrado");
  }
  return sanitize(row);
}

export async function update({ id, veterinariaId, duenioId, duenioNuevo, ...pacienteData }) {
  validatePacienteBase(pacienteData);
  const resolvedDuenioId = await resolveDuenioId({ veterinariaId, duenioId, duenioNuevo });
  const row = await pacienteRepository.update({ id, veterinariaId, duenioId: resolvedDuenioId, ...pacienteData });
  if (!row) {
    throw new ApiError(404, "Paciente no encontrado");
  }
  return sanitize(row);
}
