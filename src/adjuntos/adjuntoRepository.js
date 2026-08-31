import crypto from "node:crypto";
import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, adjuntoSk, historiaGsiPk, pacienteAnalisisGsiPk } from "../database/keys.js";

function sanitize(item) {
  return {
    id: item.id,
    veterinaria_id: item.veterinariaId,
    historia_id: item.historiaId ?? null,
    paciente_id: item.pacienteId ?? null,
    usuario_id: item.usuarioId,
    s3_key: item.s3Key,
    nombre_archivo: item.nombreArchivo,
    content_type: item.contentType,
    tamano_bytes: item.tamanoBytes,
    subido: item.subido,
    created_at: item.createdAt,
  };
}

export async function create({ veterinariaId, historiaId, pacienteId, usuarioId, s3Key, nombreArchivo, contentType, tamanoBytes, subido }) {
  const id = crypto.randomUUID();
  const item = {
    PK: vetPk(veterinariaId),
    SK: adjuntoSk(id),
    tipo: "ADJUNTO",
    id,
    veterinariaId,
    historiaId: historiaId ?? null,
    pacienteId: pacienteId ?? null,
    usuarioId,
    s3Key,
    nombreArchivo,
    contentType,
    tamanoBytes: tamanoBytes ?? null,
    subido: Boolean(subido),
    createdAt: new Date().toISOString(),
    GSI1PK: historiaId ? historiaGsiPk(historiaId) : pacienteAnalisisGsiPk(pacienteId),
    GSI1SK: adjuntoSk(id),
  };
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

export async function findById({ id, veterinariaId }) {
  const result = await dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: adjuntoSk(id) } }));
  return result.Item ? sanitize(result.Item) : null;
}

async function listByGsi1Pk({ veterinariaId, gsi1Pk }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": gsi1Pk },
    })
  );
  const items = (result.Items ?? []).filter((item) => item.PK === vetPk(veterinariaId));
  items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return items.map(sanitize);
}

export async function listByHistoria({ veterinariaId, historiaId }) {
  return listByGsi1Pk({ veterinariaId, gsi1Pk: historiaGsiPk(historiaId) });
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  return listByGsi1Pk({ veterinariaId, gsi1Pk: pacienteAnalisisGsiPk(pacienteId) });
}

export async function remove({ id, veterinariaId }) {
  const key = { PK: vetPk(veterinariaId), SK: adjuntoSk(id) };
  const existing = await dynamo.send(new GetCommand({ TableName: TABLE, Key: key }));
  if (!existing.Item) return null;

  await dynamo.send(new DeleteCommand({ TableName: TABLE, Key: key }));
  return sanitize(existing.Item);
}
