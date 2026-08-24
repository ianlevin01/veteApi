export class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({ error: "Recurso no encontrado" });
}

export function errorHandler(err, req, res, next) {
  const statusCode = err instanceof ApiError ? err.statusCode : 500;
  if (statusCode === 500) {
    console.error(`[${req.method} ${req.originalUrl}] 500:`, err);
  } else {
    console.warn(`[${req.method} ${req.originalUrl}] ${statusCode}: ${err.message}`);
  }
  res.status(statusCode).json({ error: err.message || "Error interno del servidor" });
}
