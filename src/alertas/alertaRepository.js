import { pool } from "../database/pool.js";

const SELECT_CON_PACIENTE = `
  SELECT a.id, a.descripcion, a.created_at,
         p.id AS paciente_id, p.nombre AS paciente_nombre,
         d.nombre AS duenio_nombre
  FROM alertas a
  JOIN pacientes p ON p.id = a.paciente_id
  JOIN duenios d ON d.id = p.duenio_id
`;

export async function create({ veterinariaId, pacienteId, usuarioId, descripcion }) {
  const result = await pool.query(
    `INSERT INTO alertas (veterinaria_id, paciente_id, usuario_id, descripcion)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [veterinariaId, pacienteId, usuarioId, descripcion]
  );
  return findById({ id: result.rows[0].id, veterinariaId });
}

export async function findById({ id, veterinariaId }) {
  const result = await pool.query(`${SELECT_CON_PACIENTE} WHERE a.id = $1 AND a.veterinaria_id = $2`, [
    id,
    veterinariaId,
  ]);
  return result.rows[0] ?? null;
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  const result = await pool.query(
    `${SELECT_CON_PACIENTE}
     WHERE a.veterinaria_id = $1 AND a.paciente_id = $2
     ORDER BY a.created_at DESC`,
    [veterinariaId, pacienteId]
  );
  return result.rows;
}

export async function update({ id, veterinariaId, descripcion }) {
  const result = await pool.query(
    `UPDATE alertas SET descripcion = $3 WHERE id = $1 AND veterinaria_id = $2 RETURNING id`,
    [id, veterinariaId, descripcion]
  );
  if (!result.rows[0]) {
    return null;
  }
  return findById({ id, veterinariaId });
}

export async function remove({ id, veterinariaId }) {
  const result = await pool.query(`DELETE FROM alertas WHERE id = $1 AND veterinaria_id = $2 RETURNING id`, [
    id,
    veterinariaId,
  ]);
  return Boolean(result.rows[0]);
}
