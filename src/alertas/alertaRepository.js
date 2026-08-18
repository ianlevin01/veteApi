import crypto from "node:crypto";
import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, pacienteSk, alertaSk, alertaSkPrefix, idGsiPk } from "../database/keys.js";

function sanitize(item) {
  return {
    id: item.id,
    descripcion: item.descripcion,
    created_at: item.createdAt,
    paciente_id: item.pacienteId,
    paciente_nombre: item.pacienteNombre,
    duenio_nombre: item.duenioNombre,
  };
}

export async function create({ veterinariaId, pacienteId, usuarioId, descripcion }) {
  const pacienteResult = await dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: pacienteSk(pacienteId) } }));
  const paciente = pacienteResult.Item;

  const id = crypto.randomUUID();
  const item = {
    PK: vetPk(veterinariaId),
    SK: alertaSk(pacienteId, id),
    tipo: "ALERTA",
    id,
    veterinariaId,
    pacienteId,
    usuarioId,
    descripcion,
    pacienteNombre: paciente?.nombre,
    duenioNombre: paciente?.duenioNombre,
    createdAt: new Date().toISOString(),
    GSI1PK: idGsiPk(id),
    GSI1SK: idGsiPk(id),
  };
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

async function findRaw({ id, veterinariaId }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": idGsiPk(id) },
      Limit: 1,
    })
  );
  const item = result.Items?.[0];
  return item && item.PK === vetPk(veterinariaId) ? item : null;
}

export async function findById({ id, veterinariaId }) {
  const item = await findRaw({ id, veterinariaId });
  return item ? sanitize(item) : null;
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": alertaSkPrefix(pacienteId) },
    })
  );
  const items = (result.Items ?? []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return items.map(sanitize);
}

export async function update({ id, veterinariaId, descripcion }) {
  const existing = await findRaw({ id, veterinariaId });
  if (!existing) return null;

  const item = { ...existing, descripcion };
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

export async function remove({ id, veterinariaId }) {
  const existing = await findRaw({ id, veterinariaId });
  if (!existing) return false;

  await dynamo.send(new DeleteCommand({ TableName: TABLE, Key: { PK: existing.PK, SK: existing.SK } }));
  return true;
}
