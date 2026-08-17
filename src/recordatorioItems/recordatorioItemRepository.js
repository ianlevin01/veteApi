import { pool } from "../database/pool.js";

const COLUMNAS = "id, veterinaria_id, tipo, nombre, plazo_cantidad, plazo_unidad, activo, created_at";

export async function create({ veterinariaId, tipo, nombre, plazoCantidad, plazoUnidad }) {
  const result = await pool.query(
    `INSERT INTO recordatorio_items (veterinaria_id, tipo, nombre, plazo_cantidad, plazo_unidad)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${COLUMNAS}`,
    [veterinariaId, tipo, nombre, plazoCantidad, plazoUnidad]
  );
  return result.rows[0];
}

export async function findById({ id, veterinariaId }) {
  const result = await pool.query(`SELECT ${COLUMNAS} FROM recordatorio_items WHERE id = $1 AND veterinaria_id = $2`, [
    id,
    veterinariaId,
  ]);
  return result.rows[0] ?? null;
}

export async function search({ veterinariaId, tipo, query, soloActivos }) {
  const result = await pool.query(
    `SELECT ${COLUMNAS}
     FROM recordatorio_items
     WHERE veterinaria_id = $1
       AND ($2::text IS NULL OR tipo = $2)
       AND ($3::text IS NULL OR nombre ILIKE '%' || $3 || '%')
       AND ($4::boolean IS NOT TRUE OR activo = true)
     ORDER BY tipo ASC, nombre ASC
     LIMIT 200`,
    [veterinariaId, tipo || null, query || null, Boolean(soloActivos)]
  );
  return result.rows;
}

export async function update({ id, veterinariaId, nombre, plazoCantidad, plazoUnidad, activo }) {
  const result = await pool.query(
    `UPDATE recordatorio_items
     SET nombre = $3, plazo_cantidad = $4, plazo_unidad = $5, activo = $6
     WHERE id = $1 AND veterinaria_id = $2
     RETURNING ${COLUMNAS}`,
    [id, veterinariaId, nombre, plazoCantidad, plazoUnidad, activo]
  );
  return result.rows[0] ?? null;
}
