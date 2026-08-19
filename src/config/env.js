import "dotenv/config";

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}`);
  }
  return value;
}

export const env = {
  port: process.env.PORT || 4000,
  jwt: {
    accessSecret: required("JWT_ACCESS_SECRET"),
    refreshSecret: required("JWT_REFRESH_SECRET"),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },
  // CORS_ORIGIN acepta uno o varios origenes separados por coma, ej:
  // "https://vete-system.vercel.app,https://ventaz.store"
  corsOrigins: (process.env.CORS_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  aws: {
    region: required("AWS_REGION"),
    accessKey: required("AWS_ACCESS_KEY"),
    secretKey: required("AWS_SECRET_KEY"),
    bucket: required("AWS_BUCKET"),
  },
  openai: {
    // No usamos required(): si falta, el resto de la app sigue funcionando
    // y solo /api/ia devuelve error al momento de usarse (ver iaService.js).
    apiKey: process.env.OPENAI_API_KEY || null,
    model: process.env.OPENAI_MODEL || "gpt-4o",
  },
  dynamo: {
    table: process.env.AWS_DYNAMO_TABLE || "VeteApp",
  },
};
