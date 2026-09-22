import crypto from "node:crypto";
import { PutCommand, GetCommand, QueryCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, pacienteSk, vetDuenioGsiPk } from "../database/keys.js";

function sanitize(item) {
  return {
    id: item.id,
    nombre: item.nombre,
    especie: item.especie,
    raza: item.raza,
    sexo: item.sexo,
    fecha_nacimiento: item.fechaNacimiento,
    peso: item.peso,
    color: item.color,
    esterilizado: item.esterilizado,
    microchip: item.microchip,
    activo: item.activo,
    created_at: item.createdAt,
    duenio_id: item.duenioId,
    duenio_nombre: item.duenioNombre,
    duenio_telefono: item.duenioTelefono,
    duenio_email: item.duenioEmail,
    duenio_direccion: item.duenioDireccion,
  };
}

function buildItem({
  id,
  veterinariaId,
  duenioId,
  duenioNombre,
  duenioTelefono,
  duenioEmail,
  duenioDireccion,
  nombre,
  especie,
  raza,
  sexo,
  fechaNacimiento,
  peso,
  color,
  esterilizado,
  microchip,
  activo,
  createdAt,
}) {
  return {
    PK: vetPk(veterinariaId),
    SK: pacienteSk(id),
    tipo: "PACIENTE",
    id,
    veterinariaId,
    duenioId,
    duenioNombre,
    duenioTelefono: duenioTelefono ?? null,
    duenioEmail: duenioEmail ?? null,
    duenioDireccion: duenioDireccion ?? null,
    nombre,
    especie,
    raza: raza ?? null,
    sexo: sexo ?? null,
    fechaNacimiento: fechaNacimiento ?? null,
    peso: peso ?? null,
    color: color ?? null,
    esterilizado: Boolean(esterilizado),
    microchip: microchip ?? null,
    activo,
    createdAt,
    GSI4PK: vetDuenioGsiPk(veterinariaId, duenioId),
    GSI4SK: pacienteSk(id),
  };
}

export async function create(data) {
  const id = crypto.randomUUID();
  const item = buildItem({ ...data, id, activo: true, createdAt: new Date().toISOString() });
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}

export async function findById({ id, veterinariaId }) {
  const result = await dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: pacienteSk(id) } }));
  return result.Item ? sanitize(result.Item) : null;
}

export async function belongsToVeterinaria({ id, veterinariaId }) {
  const result = await dynamo.send(
    new GetCommand({
      TableName: TABLE,
      Key: { PK: vetPk(veterinariaId), SK: pacienteSk(id) },
      ProjectionExpression: "id",
    })
  );
  return Boolean(result.Item);
}

export async function search({ veterinariaId, query }) {
  let items = [];
  let ExclusiveStartKey;
  do {
    const result = await dynamo.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        FilterExpression: "tipo = :tipo AND activo = :activo",
        ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": "PACIENTE#", ":tipo": "PACIENTE", ":activo": true },
        ExclusiveStartKey,
      })
    );
    items = items.concat(result.Items ?? []);
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);

  if (query) {
    const needle = query.toLowerCase();
    items = items.filter(
      (item) => item.nombre?.toLowerCase().includes(needle) || item.duenioNombre?.toLowerCase().includes(needle)
    );
  }
  items.sort((a, b) => a.nombre.localeCompare(b.nombre));
  return items.map(sanitize);
}

export async function update({ id, veterinariaId, ...data }) {
  const existing = await dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: pacienteSk(id) } }));
  if (!existing.Item) return null;

  const item = buildItem({ ...data, id, veterinariaId, activo: existing.Item.activo, createdAt: existing.Item.createdAt });
  await dynamo.send(new PutCommand({ TableName: TABLE, Item: item }));
  return sanitize(item);
}
