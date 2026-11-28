import crypto from "node:crypto";
import { PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, catalogoSk, catalogoSkPrefix, idGsiPk } from "../database/keys.js";

function sanitize(item) {
  return {
    id: item.id,
    veterinaria_id: item.veterinariaId,
    tipo: item.tipo,
    nombre: item.nombre,
    plazo_cantidad: item.plazoCantidad,
    plazo_unidad: item.plazoUnidad,
    activo: item.activo,
    created_at: item.createdAt,
  };
}

export async function create({ veterinariaId, tipo, nombre, plazoCantidad, plazoUnidad }) {
  const id = crypto.randomUUID();
  const item = {
    PK: vetPk(veterinariaId),
    SK: catalogoSk(tipo, id),
    GSI1PK: idGsiPk(id),
    GSI1SK: idGsiPk(id),
    id,
    veterinariaId,
    tipo,
    nombre,
    plazoCantidad,
    plazoUnidad,
    activo: true,
    createdAt: new Date().toISOString(),
  };
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

export async function findById({ id, veterinariaId }) {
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
  if (!item || item.PK !== vetPk(veterinariaId)) return null;
  return sanitize(item);
}

// Los medicamentos ya no se usan: los items que quedaron en la base no se listan nunca,
// por eso sin tipo explicito se busca solo entre las vacunas.
export async function search({ veterinariaId, tipo, query, soloActivos }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": catalogoSkPrefix(tipo || "vacuna") },
    })
  );
  let items = result.Items ?? [];
  if (soloActivos) items = items.filter((item) => item.activo);
  if (query) {
    const needle = query.toLowerCase();
    items = items.filter((item) => item.nombre?.toLowerCase().includes(needle));
  }
  items.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre));
  return items.slice(0, 200).map(sanitize);
}

export async function update({ id, veterinariaId, nombre, plazoCantidad, plazoUnidad, activo }) {
  const existing = await findByIdRaw({ id, veterinariaId });
  if (!existing) return null;

  const item = {
    ...existing,
    nombre,
    plazoCantidad,
    plazoUnidad,
    activo: Boolean(activo),
  };
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

async function findByIdRaw({ id, veterinariaId }) {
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
