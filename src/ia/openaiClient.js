import OpenAI from "openai";
import { env } from "../config/env.js";
import { ApiError } from "../middlewares/errorHandler.js";

let client = null;

export function getOpenaiClient() {
  if (!env.openai.apiKey) {
    throw new ApiError(503, "La carga con IA no esta configurada todavia (falta OPENAI_API_KEY en el servidor)");
  }
  if (!client) {
    client = new OpenAI({ apiKey: env.openai.apiKey });
  }
  return client;
}
