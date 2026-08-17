import { pool } from "../database/pool.js";

const SELECT_BASE = `
  SELECT r.id, r.fecha_aplicacion, r.plazo_cantidad, r.plazo_unidad, r.fecha_vencimiento, r.updated_at,
         p.id AS paciente_id, p.nombre AS paciente_nombre,
         d.nombre AS duenio_nombre,
         ri.id AS item_id, ri.tipo, ri.nombre AS item_nombre
  FROM recordatorios r
  JOIN pacientes p ON p.id = r.paciente_id
  JOIN duenios d ON d.id = p.duenio_id
  JOIN recordatorio_items ri ON ri.id = r.item_id
`;

export async function listByPaciente({ veterinariaId, pacienteId }) {
  const result = await pool.query(
    `${SELECT_BASE} WHERE r.veterinaria_id = $1 AND r.paciente_id = $2 ORDER BY r.fecha_vencimiento ASC`,
    [veterinariaId, pacienteId]
  );
  return result.rows;
}

export async function listByVeterinaria({ veterinariaId }) {
  const result = await pool.query(`${SELECT_BASE} WHERE r.veterinaria_id = $1 ORDER BY r.fecha_vencimiento ASC`, [
    veterinariaId,
  ]);
  return result.rows;
}

export async function remove({ id, veterinariaId }) {
  const result = await pool.query(`DELETE FROM recordatorios WHERE id = $1 AND veterinaria_id = $2 RETURNING id`, [
    id,
    veterinariaId,
  ]);
  return Boolean(result.rows[0]);
}
