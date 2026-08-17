import { pool } from "../database/pool.js";

export async function create({ veterinariaId, nombre, telefono, email, direccion }) {
  const result = await pool.query(
    `INSERT INTO duenios (veterinaria_id, nombre, telefono, email, direccion)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, nombre, telefono, email, direccion, created_at`,
    [veterinariaId, nombre, telefono ?? null, email ?? null, direccion ?? null]
  );
  return result.rows[0];
}

export async function findById({ id, veterinariaId }) {
  const result = await pool.query(
    `SELECT id, nombre, telefono, email, direccion, created_at
     FROM duenios
     WHERE id = $1 AND veterinaria_id = $2`,
    [id, veterinariaId]
  );
  return result.rows[0] ?? null;
}

export async function search({ veterinariaId, query }) {
  const result = await pool.query(
    `SELECT id, nombre, telefono, email, direccion, created_at
     FROM duenios
     WHERE veterinaria_id = $1 AND ($2::text IS NULL OR nombre ILIKE '%' || $2 || '%')
     ORDER BY nombre ASC
     LIMIT 50`,
    [veterinariaId, query || null]
  );
  return result.rows;
}

export async function update({ id, veterinariaId, nombre, telefono, email, direccion }) {
  const result = await pool.query(
    `UPDATE duenios
     SET nombre = $3, telefono = $4, email = $5, direccion = $6
     WHERE id = $1 AND veterinaria_id = $2
     RETURNING id, nombre, telefono, email, direccion, created_at`,
    [id, veterinariaId, nombre, telefono ?? null, email ?? null, direccion ?? null]
  );
  return result.rows[0] ?? null;
}
