import { pool } from "../database/pool.js";

const SELECT_CON_DUENIO = `
  SELECT p.id, p.nombre, p.especie, p.raza, p.sexo, p.fecha_nacimiento, p.peso, p.color,
         p.esterilizado, p.microchip, p.activo, p.created_at,
         d.id AS duenio_id, d.nombre AS duenio_nombre, d.telefono AS duenio_telefono,
         d.email AS duenio_email, d.direccion AS duenio_direccion
  FROM pacientes p
  JOIN duenios d ON d.id = p.duenio_id
`;

export async function create({
  veterinariaId,
  duenioId,
  nombre,
  especie,
  raza,
  sexo,
  fechaNacimiento,
  peso,
  color,
  esterilizado,
  microchip,
}) {
  const result = await pool.query(
    `INSERT INTO pacientes
       (veterinaria_id, duenio_id, nombre, especie, raza, sexo, fecha_nacimiento, peso, color, esterilizado, microchip)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id`,
    [
      veterinariaId,
      duenioId,
      nombre,
      especie,
      raza ?? null,
      sexo ?? null,
      fechaNacimiento ?? null,
      peso ?? null,
      color ?? null,
      Boolean(esterilizado),
      microchip ?? null,
    ]
  );
  return findById({ id: result.rows[0].id, veterinariaId });
}

export async function findById({ id, veterinariaId }) {
  const result = await pool.query(
    `${SELECT_CON_DUENIO} WHERE p.id = $1 AND p.veterinaria_id = $2`,
    [id, veterinariaId]
  );
  return result.rows[0] ?? null;
}

export async function belongsToVeterinaria({ id, veterinariaId }) {
  const result = await pool.query(
    `SELECT id FROM pacientes WHERE id = $1 AND veterinaria_id = $2`,
    [id, veterinariaId]
  );
  return Boolean(result.rows[0]);
}

export async function search({ veterinariaId, query }) {
  const result = await pool.query(
    `${SELECT_CON_DUENIO}
     WHERE p.veterinaria_id = $1
       AND p.activo = true
       AND ($2::text IS NULL OR p.nombre ILIKE '%' || $2 || '%' OR d.nombre ILIKE '%' || $2 || '%')
     ORDER BY p.nombre ASC
     LIMIT 50`,
    [veterinariaId, query || null]
  );
  return result.rows;
}

export async function update({
  id,
  veterinariaId,
  duenioId,
  nombre,
  especie,
  raza,
  sexo,
  fechaNacimiento,
  peso,
  color,
  esterilizado,
  microchip,
}) {
  const result = await pool.query(
    `UPDATE pacientes
     SET duenio_id = $3, nombre = $4, especie = $5, raza = $6, sexo = $7,
         fecha_nacimiento = $8, peso = $9, color = $10, esterilizado = $11, microchip = $12
     WHERE id = $1 AND veterinaria_id = $2
     RETURNING id`,
    [
      id,
      veterinariaId,
      duenioId,
      nombre,
      especie,
      raza ?? null,
      sexo ?? null,
      fechaNacimiento ?? null,
      peso ?? null,
      color ?? null,
      Boolean(esterilizado),
      microchip ?? null,
    ]
  );
  if (!result.rows[0]) {
    return null;
  }
  return findById({ id, veterinariaId });
}
