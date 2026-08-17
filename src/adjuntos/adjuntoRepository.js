import { pool } from "../database/pool.js";

const COLUMNAS = "id, veterinaria_id, historia_id, usuario_id, s3_key, nombre_archivo, content_type, tamano_bytes, subido, created_at";

export async function create({ veterinariaId, historiaId, usuarioId, s3Key, nombreArchivo, contentType, tamanoBytes, subido }) {
  const result = await pool.query(
    `INSERT INTO adjuntos (veterinaria_id, historia_id, usuario_id, s3_key, nombre_archivo, content_type, tamano_bytes, subido)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${COLUMNAS}`,
    [veterinariaId, historiaId, usuarioId, s3Key, nombreArchivo, contentType, tamanoBytes ?? null, Boolean(subido)]
  );
  return result.rows[0];
}

export async function findById({ id, veterinariaId }) {
  const result = await pool.query(`SELECT ${COLUMNAS} FROM adjuntos WHERE id = $1 AND veterinaria_id = $2`, [
    id,
    veterinariaId,
  ]);
  return result.rows[0] ?? null;
}

export async function listByHistoria({ veterinariaId, historiaId }) {
  const result = await pool.query(
    `SELECT ${COLUMNAS} FROM adjuntos WHERE veterinaria_id = $1 AND historia_id = $2 ORDER BY created_at ASC`,
    [veterinariaId, historiaId]
  );
  return result.rows;
}

export async function remove({ id, veterinariaId }) {
  const result = await pool.query(`DELETE FROM adjuntos WHERE id = $1 AND veterinaria_id = $2 RETURNING s3_key`, [
    id,
    veterinariaId,
  ]);
  return result.rows[0] ?? null;
}
