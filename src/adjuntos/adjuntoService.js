import crypto from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "../middlewares/errorHandler.js";
import { s3Client } from "../storage/s3Client.js";
import { env } from "../config/env.js";
import * as adjuntoRepository from "./adjuntoRepository.js";
import * as historiaClinicaRepository from "../historiasClinicas/historiaClinicaRepository.js";

export const CONTENT_TYPES_VALIDOS = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "application/pdf",
];
export const MAX_BYTES = 15 * 1024 * 1024;
const URL_EXPIRACION_SEGUNDOS = 300;

// Las fotos sacadas directo con la camara del celular a veces llegan con un
// content-type vacio o generico ("application/octet-stream") en vez del real
// -es un problema conocido de varios navegadores moviles, no algo que
// podamos evitar del lado del cliente-, asi que si el tipo reportado no es
// uno de los validos, lo inferimos por la extension del nombre de archivo
// en vez de rechazar el adjunto directamente.
const EXTENSION_A_TIPO = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".pdf": "application/pdf",
};

function resolverContentType(nombreArchivo, contentTypeReportado) {
  if (CONTENT_TYPES_VALIDOS.includes(contentTypeReportado)) {
    return contentTypeReportado;
  }
  const punto = nombreArchivo?.lastIndexOf(".") ?? -1;
  if (punto < 0) return null;
  const extension = nombreArchivo.slice(punto).toLowerCase();
  return EXTENSION_A_TIPO[extension] ?? null;
}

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

  const tipoResuelto = resolverContentType(nombreArchivo, contentType);
  console.log("[adjuntos] subir:", { nombreArchivo, contentTypeReportado: contentType, tipoResuelto });
  if (!tipoResuelto) {
    throw new ApiError(400, `Tipo de archivo no permitido, debe ser: ${CONTENT_TYPES_VALIDOS.join(", ")}`);
  }

  const s3Key = `veterinarias/${veterinariaId}/historias/${historiaId}/${crypto.randomUUID()}-${nombreArchivo}`;

  try {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: env.aws.bucket,
        Key: s3Key,
        Body: buffer,
        ContentType: tipoResuelto,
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
    contentType: tipoResuelto,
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
