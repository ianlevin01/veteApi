import { ApiError } from "../middlewares/errorHandler.js";
import * as historiaClinicaRepository from "./historiaClinicaRepository.js";
import * as pacienteRepository from "../pacientes/pacienteRepository.js";
import * as recordatorioItemRepository from "../recordatorioItems/recordatorioItemRepository.js";
import { calcularFechaVencimiento } from "../utils/plazo.js";

export const REALIZADA_POR_VALIDOS = ["Marcela", "Mariana"];

function validarCamposConsulta({ motivoConsulta, historiaClinica, realizadaPor }) {
  if (!motivoConsulta) {
    throw new ApiError(400, "El motivo de consulta es requerido");
  }
  if (!historiaClinica || !historiaClinica.trim()) {
    throw new ApiError(400, "La historia clinica es requerida");
  }
  // Es opcional: si no se indica nadie queda sin registrar, pero si se indica tiene que ser una de las dos.
  if (realizadaPor && !REALIZADA_POR_VALIDOS.includes(realizadaPor)) {
    throw new ApiError(400, `Quien hizo la consulta debe ser: ${REALIZADA_POR_VALIDOS.join(" o ")}`);
  }
}

async function assertPacienteExiste({ pacienteId, veterinariaId }) {
  const existe = await pacienteRepository.belongsToVeterinaria({ id: pacienteId, veterinariaId });
  if (!existe) {
    throw new ApiError(404, "Paciente no encontrado");
  }
}

async function resolverItems({ veterinariaId, items }) {
  if (!items || items.length === 0) {
    return [];
  }
  const resueltos = [];
  for (const entrada of items) {
    if (!entrada.itemId || !entrada.fechaAplicacion) {
      throw new ApiError(400, "Cada vacuna aplicada necesita item y fecha de aplicacion");
    }
    const catalogoItem = await recordatorioItemRepository.findById({ id: entrada.itemId, veterinariaId });
    if (!catalogoItem || !catalogoItem.activo) {
      throw new ApiError(400, "El item de recordatorio elegido no existe o esta inactivo");
    }
    if (catalogoItem.tipo !== "vacuna") {
      throw new ApiError(400, "Solo se pueden registrar vacunas");
    }
    const plazoCantidad = entrada.plazoCantidad ?? catalogoItem.plazo_cantidad;
    const plazoUnidad = entrada.plazoUnidad ?? catalogoItem.plazo_unidad;
    resueltos.push({
      itemId: entrada.itemId,
      tipo: catalogoItem.tipo,
      nombre: catalogoItem.nombre,
      fechaAplicacion: entrada.fechaAplicacion,
      plazoCantidad,
      plazoUnidad,
      fechaVencimiento: calcularFechaVencimiento(entrada.fechaAplicacion, plazoCantidad, plazoUnidad),
    });
  }
  return resueltos;
}

export async function create({
  veterinariaId,
  pacienteId,
  usuarioId,
  motivoConsulta,
  historiaClinica,
  cirugia,
  realizadaPor,
  items,
  ...resto
}) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  validarCamposConsulta({ motivoConsulta, historiaClinica, realizadaPor });
  const itemsResueltos = await resolverItems({ veterinariaId, items });
  return historiaClinicaRepository.crearConItems({
    veterinariaId,
    pacienteId,
    usuarioId,
    motivoConsulta,
    historiaClinica,
    cirugia: cirugia?.trim() || null,
    realizadaPor: realizadaPor || null,
    ...resto,
    items: itemsResueltos,
  });
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  return historiaClinicaRepository.listByPaciente({ veterinariaId, pacienteId });
}

export async function getById({ id, veterinariaId, pacienteId }) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  const historia = await historiaClinicaRepository.findByIdConItems({ id, veterinariaId, pacienteId });
  if (!historia) {
    throw new ApiError(404, "Consulta no encontrada");
  }
  return historia;
}

export async function update({
  id,
  veterinariaId,
  pacienteId,
  motivoConsulta,
  historiaClinica,
  cirugia,
  realizadaPor,
  items,
  ...resto
}) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  validarCamposConsulta({ motivoConsulta, historiaClinica, realizadaPor });
  const itemsResueltos = await resolverItems({ veterinariaId, items });
  const historia = await historiaClinicaRepository.actualizarConItems({
    id,
    veterinariaId,
    pacienteId,
    motivoConsulta,
    historiaClinica,
    cirugia: cirugia?.trim() || null,
    realizadaPor: realizadaPor || null,
    ...resto,
    items: itemsResueltos,
  });
  if (!historia) {
    throw new ApiError(404, "Consulta no encontrada");
  }
  return historia;
}

export async function remove({ id, veterinariaId, pacienteId }) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  const eliminada = await historiaClinicaRepository.eliminarConRecalculo({ id, veterinariaId, pacienteId });
  if (!eliminada) {
    throw new ApiError(404, "Consulta no encontrada");
  }
}
