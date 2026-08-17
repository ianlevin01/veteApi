import { ApiError } from "../middlewares/errorHandler.js";
import * as recordatorioRepository from "./recordatorioRepository.js";
import * as pacienteRepository from "../pacientes/pacienteRepository.js";

const DIAS_PROXIMO = 30;
const ESTADOS_VALIDOS = ["vencido", "proximo", "vigente"];

function calcularEstado(fechaVencimiento) {
  const hoy = new Date().toISOString().slice(0, 10);
  const limiteProximo = new Date();
  limiteProximo.setDate(limiteProximo.getDate() + DIAS_PROXIMO);
  const limiteProximoStr = limiteProximo.toISOString().slice(0, 10);

  const vencStr = new Date(fechaVencimiento).toISOString().slice(0, 10);
  if (vencStr < hoy) return "vencido";
  if (vencStr <= limiteProximoStr) return "proximo";
  return "vigente";
}

function sanitize(row) {
  return {
    id: row.id,
    fechaAplicacion: row.fecha_aplicacion,
    plazoCantidad: row.plazo_cantidad,
    plazoUnidad: row.plazo_unidad,
    fechaVencimiento: row.fecha_vencimiento,
    estado: calcularEstado(row.fecha_vencimiento),
    updatedAt: row.updated_at,
    paciente: { id: row.paciente_id, nombre: row.paciente_nombre, duenioNombre: row.duenio_nombre },
    item: { id: row.item_id, tipo: row.tipo, nombre: row.item_nombre },
  };
}

async function assertPacienteExiste({ pacienteId, veterinariaId }) {
  const existe = await pacienteRepository.belongsToVeterinaria({ id: pacienteId, veterinariaId });
  if (!existe) {
    throw new ApiError(404, "Paciente no encontrado");
  }
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  await assertPacienteExiste({ pacienteId, veterinariaId });
  const rows = await recordatorioRepository.listByPaciente({ veterinariaId, pacienteId });
  return rows.map(sanitize);
}

export async function listByVeterinaria({ veterinariaId, estado }) {
  if (estado && !ESTADOS_VALIDOS.includes(estado)) {
    throw new ApiError(400, `Estado invalido, debe ser: ${ESTADOS_VALIDOS.join(", ")}`);
  }
  const rows = await recordatorioRepository.listByVeterinaria({ veterinariaId });
  const sanitizados = rows.map(sanitize);
  return estado ? sanitizados.filter((r) => r.estado === estado) : sanitizados;
}

export async function remove({ id, veterinariaId }) {
  const eliminado = await recordatorioRepository.remove({ id, veterinariaId });
  if (!eliminado) {
    throw new ApiError(404, "Recordatorio no encontrado");
  }
}
