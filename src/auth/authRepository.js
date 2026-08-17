import { pool } from "../database/pool.js";

export async function createVeterinariaConUsuario({ veterinaria, usuario }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const veterinariaResult = await client.query(
      `INSERT INTO veterinarias (nombre, email, telefono, direccion)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nombre, email, telefono, direccion, activo, created_at`,
      [veterinaria.nombre, veterinaria.email, veterinaria.telefono ?? null, veterinaria.direccion ?? null]
    );
    const veterinariaRow = veterinariaResult.rows[0];

    const usuarioResult = await client.query(
      `INSERT INTO usuarios (veterinaria_id, nombre, email, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, veterinaria_id, nombre, email, activo, created_at`,
      [veterinariaRow.id, usuario.nombre, usuario.email, usuario.passwordHash]
    );

    await client.query("COMMIT");
    return { veterinaria: veterinariaRow, usuario: usuarioResult.rows[0] };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function findUsuarioByEmailConVeterinaria(email) {
  const result = await pool.query(
    `SELECT u.id, u.veterinaria_id, u.nombre, u.email, u.password_hash, u.activo,
            v.nombre AS veterinaria_nombre, v.email AS veterinaria_email
     FROM usuarios u
     JOIN veterinarias v ON v.id = u.veterinaria_id
     WHERE u.email = $1`,
    [email]
  );
  return result.rows[0] ?? null;
}

export async function findUsuarioConVeterinariaById(id) {
  const result = await pool.query(
    `SELECT u.id, u.veterinaria_id, u.nombre, u.email, u.activo,
            v.nombre AS veterinaria_nombre, v.email AS veterinaria_email
     FROM usuarios u
     JOIN veterinarias v ON v.id = u.veterinaria_id
     WHERE u.id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findUsuarioActivoById(id) {
  const result = await pool.query(
    `SELECT id, veterinaria_id, activo FROM usuarios WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function saveRefreshToken({ usuarioId, tokenHash, expiresAt }) {
  const result = await pool.query(
    `INSERT INTO refresh_tokens (usuario_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [usuarioId, tokenHash, expiresAt]
  );
  return result.rows[0].id;
}

export async function findActiveRefreshToken(tokenHash) {
  const result = await pool.query(
    `SELECT id, usuario_id, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = $1`,
    [tokenHash]
  );
  return result.rows[0] ?? null;
}

export async function revokeRefreshToken(id) {
  await pool.query(`UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1`, [id]);
}
