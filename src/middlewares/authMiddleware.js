import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { ApiError } from "./errorHandler.js";

export function authMiddleware(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "No autorizado");
  }

  const token = header.slice("Bearer ".length);

  try {
    const payload = jwt.verify(token, env.jwt.accessSecret);
    req.usuarioId = payload.usuarioId;
    req.veterinariaId = payload.veterinariaId;
    next();
  } catch {
    throw new ApiError(401, "Token invalido o expirado");
  }
}
