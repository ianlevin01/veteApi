import crypto from "node:crypto";
import { PutCommand, GetCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, duenioSk, vetDuenioGsiPk } from "../database/keys.js";

function sanitize(item) {
  return {
    id: item.id,
    nombre: item.nombre,
    telefono: item.telefono,
    email: item.email,
    direccion: item.direccion,
    created_at: item.createdAt,
  };
}

export async function create({ veterinariaId, nombre, telefono, email, direccion }) {
  const id = crypto.randomUUID();
  const item = {
    PK: vetPk(veterinariaId),
    SK: duenioSk(id),
    tipo: "DUENIO",
    id,
    veterinariaId,
    nombre,
    telefono: telefono ?? null,
    email: email ?? null,
    direccion: direccion ?? null,
    createdAt: new Date().toISOString(),
  };
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

export async function findById({ id, veterinariaId }) {
  const result = await dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: duenioSk(id) } }));
  return result.Item ? sanitize(result.Item) : null;
}

export async function search({ veterinariaId, query }) {
  let items = [];
  let ExclusiveStartKey;
  do {
    const result = await dynamo.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": "DUENIO#" },
        ExclusiveStartKey,
      })
    );
    items = items.concat(result.Items ?? []);
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  if (query) {
    const needle = query.toLowerCase();
    items = items.filter((item) => item.nombre?.toLowerCase().includes(needle));
  }
  items.sort((a, b) => a.nombre.localeCompare(b.nombre));
  return items.map(sanitize);
}

export async function update({ id, veterinariaId, nombre, telefono, email, direccion }) {
  const key = { PK: vetPk(veterinariaId), SK: duenioSk(id) };
  const result = await dynamo.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: key,
      ConditionExpression: "attribute_exists(PK)",
      UpdateExpression: "SET nombre = :nombre, telefono = :telefono, email = :email, direccion = :direccion",
      ExpressionAttributeValues: {
        ":nombre": nombre,
        ":telefono": telefono ?? null,
        ":email": email ?? null,
        ":direccion": direccion ?? null,
      },
      ReturnValues: "ALL_NEW",
    })
  ).catch((err) => {
    if (err.name === "ConditionalCheckFailedException") return null;
    throw err;
  });

  if (!result) return null;

  await propagarAPacientes({ veterinariaId, duenioId: id, nombre, telefono, email, direccion });

  return sanitize(result.Attributes);
}

async function propagarAPacientes({ veterinariaId, duenioId, nombre, telefono, email, direccion }) {
  const pacientes = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI4",
      KeyConditionExpression: "GSI4PK = :pk",
      ExpressionAttributeValues: { ":pk": vetDuenioGsiPk(veterinariaId, duenioId) },
    })
  );

  await Promise.all(
    (pacientes.Items ?? []).map((paciente) =>
      dynamo.send(
        new UpdateCommand({
          TableName: TABLE,
          Key: { PK: paciente.PK, SK: paciente.SK },
          UpdateExpression:
            "SET duenioNombre = :nombre, duenioTelefono = :telefono, duenioEmail = :email, duenioDireccion = :direccion",
          ExpressionAttributeValues: {
            ":nombre": nombre,
            ":telefono": telefono ?? null,
            ":email": email ?? null,
            ":direccion": direccion ?? null,
          },
        })
      )
    )
  );
}
