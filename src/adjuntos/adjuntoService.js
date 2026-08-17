import crypto from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "../middlewares/errorHandler.js";
import { s3Client } from "../storage/s3Client.js";
import { env } from "../config/env.js";
import * as adjuntoRepository from "./adjuntoRepository.js";
import * as historiaClinicaRepository from "../historiasClinicas/historiaClinicaRepository.js";

export const CONTENT_TYPES_VALIDOS = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];
export const MAX_BYTES = 15 * 1024 * 1024;
const URL_EXPIRACION_SEGUNDOS = 300;

function sanitize(row) {
  return {
    id: row.id,
    nombreArchivo: row.nombre_archivo,
    contentType: row.content_type,
    tamanoBytes: row.tamano_bytes,
    subido: row.subido,
    createdAt: row.created_at,
  };
}

async function assertHistoriaExiste({ historiaId, pacienteId, veterinariaId }) {
  const existe = await historiaClinicaRepository.belongsToPaciente({ id: historiaId, veterinariaId, pacienteId });
  if (!existe) {
    throw new ApiError(404, "Consulta no encontrada");
  }
}

export async function subir({ veterinariaId, pacienteId, historiaId, usuarioId, nombreArchivo, contentType, buffer }) {
  await assertHistoriaExiste({ historiaId, pacienteId, veterinariaId });

  if (!CONTENT_TYPES_VALIDOS.includes(contentType)) {
    throw new ApiError(400, `Tipo de archivo no permitido, debe ser: ${CONTENT_TYPES_VALIDOS.join(", ")}`);
  }

  const s3Key = `veterinarias/${veterinariaId}/historias/${historiaId}/${crypto.randomUUID()}-${nombreArchivo}`;

  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.aws.bucket,
        Key: s3Key,
        Body: buffer,
        ContentType: contentType,
      })
    );
  } catch (err) {
    console.error(err);
    throw new ApiError(502, "No se pudo subir el archivo a almacenamiento");
  }

  const adjunto = await adjuntoRepository.create({
    veterinariaId,
    historiaId,
    usuarioId,
    s3Key,
    nombreArchivo,
    contentType,
    tamanoBytes: buffer.length,
    subido: true,
  });

  return sanitize(adjunto);
}

export async function listByHistoria({ veterinariaId, pacienteId, historiaId }) {
  await assertHistoriaExiste({ historiaId, pacienteId, veterinariaId });
  const rows = await adjuntoRepository.listByHistoria({ veterinariaId, historiaId });
  return rows.filter((r) => r.subido).map(sanitize);
}

export async function getUrlDescarga({ id, veterinariaId }) {
  const adjunto = await adjuntoRepository.findById({ id, veterinariaId });
  if (!adjunto) {
    throw new ApiError(404, "Adjunto no encontrado");
  }
  const url = await getSignedUrl(s3Client, new GetObjectCommand({ Bucket: env.aws.bucket, Key: adjunto.s3_key }), {
    expiresIn: URL_EXPIRACION_SEGUNDOS,
  });
  return { url, nombreArchivo: adjunto.nombre_archivo };
}

export async function remove({ id, veterinariaId }) {
  const eliminado = await adjuntoRepository.remove({ id, veterinariaId });
  if (!eliminado) {
    throw new ApiError(404, "Adjunto no encontrado");
  }
  await s3Client.send(new DeleteObjectCommand({ Bucket: env.aws.bucket, Key: eliminado.s3_key }));
}
