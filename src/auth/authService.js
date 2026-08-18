import bcrypt from "bcrypt";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as authRepository from "./authRepository.js";

const SALT_ROUNDS = 10;

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function buildAccessToken(usuario) {
  return jwt.sign(
    { usuarioId: usuario.id, veterinariaId: usuario.veterinaria_id },
    env.jwt.accessSecret,
    { expiresIn: env.jwt.accessExpiresIn }
  );
}

function addDuration(date, duration) {
  const match = /^(\d+)(s|m|h|d)$/.exec(duration);
  if (!match) {
    throw new Error(`Duracion invalida: ${duration}`);
  }
  const value = Number(match[1]);
  const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  return new Date(date.getTime() + value * unitMs);
}

async function issueTokens(usuario) {
  const accessToken = buildAccessToken(usuario);
  const refreshToken = crypto.randomBytes(48).toString("hex");
  const expiresAt = addDuration(new Date(), env.jwt.refreshExpiresIn);

  await authRepository.saveRefreshToken({
    usuarioId: usuario.id,
    veterinariaId: usuario.veterinaria_id,
    tokenHash: hashToken(refreshToken),
    expiresAt,
  });

  return { accessToken, refreshToken };
}

function sanitizeUsuarioConVeterinaria(row) {
  return {
    usuario: { id: row.id, nombre: row.nombre, email: row.email },
    veterinaria: { id: row.veterinaria_id, nombre: row.veterinaria_nombre, email: row.veterinaria_email },
  };
}

export async function register({ veterinaria, usuario }) {
  if (!veterinaria?.nombre || !veterinaria?.email) {
    throw new ApiError(400, "Faltan datos de la veterinaria (nombre, email)");
  }
  if (!usuario?.nombre || !usuario?.email || !usuario?.password) {
    throw new ApiError(400, "Faltan datos del usuario (nombre, email, password)");
  }
  if (usuario.password.length < 8) {
    throw new ApiError(400, "La contrasena debe tener al menos 8 caracteres");
  }

  const passwordHash = await bcrypt.hash(usuario.password, SALT_ROUNDS);

  let created;
  try {
    created = await authRepository.createVeterinariaConUsuario({
      veterinaria,
      usuario: { nombre: usuario.nombre, email: usuario.email, passwordHash },
    });
  } catch (err) {
    if (err.code === "23505") {
      throw new ApiError(409, "El email de la veterinaria o del usuario ya esta registrado");
    }
    throw err;
  }

  const tokens = await issueTokens(created.usuario);

  return {
    ...tokens,
    usuario: { id: created.usuario.id, nombre: created.usuario.nombre, email: created.usuario.email },
    veterinaria: { id: created.veterinaria.id, nombre: created.veterinaria.nombre, email: created.veterinaria.email },
  };
}

export async function login({ email, password }) {
  if (!email || !password) {
    throw new ApiError(400, "Email y password son requeridos");
  }

  const row = await authRepository.findUsuarioByEmailConVeterinaria(email);
  if (!row || !row.activo) {
    throw new ApiError(401, "Credenciales invalidas");
  }

  const passwordMatches = await bcrypt.compare(password, row.password_hash);
  if (!passwordMatches) {
    throw new ApiError(401, "Credenciales invalidas");
  }

  const tokens = await issueTokens(row);
  return { ...tokens, ...sanitizeUsuarioConVeterinaria(row) };
}

export async function refresh(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token requerido");
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await authRepository.findActiveRefreshToken(tokenHash);
  if (!stored || stored.revoked_at || new Date(stored.expires_at) < new Date()) {
    throw new ApiError(401, "Refresh token invalido o expirado");
  }

  await authRepository.revokeRefreshToken(stored.id);

  const usuario = await authRepository.findUsuarioActivoById({
    usuarioId: stored.usuario_id,
    veterinariaId: stored.veterinaria_id,
  });
  if (!usuario || !usuario.activo) {
    throw new ApiError(401, "Usuario invalido");
  }

  return issueTokens(usuario);
}

export async function logout(refreshToken) {
  if (!refreshToken) {
    return;
  }
  const tokenHash = hashToken(refreshToken);
  const stored = await authRepository.findActiveRefreshToken(tokenHash);
  if (stored && !stored.revoked_at) {
    await authRepository.revokeRefreshToken(stored.id);
  }
}

export async function me({ usuarioId, veterinariaId }) {
  const row = await authRepository.findUsuarioConVeterinariaById({ usuarioId, veterinariaId });
  if (!row) {
    throw new ApiError(404, "Usuario no encontrado");
  }
  return sanitizeUsuarioConVeterinaria(row);
}
