import crypto from "node:crypto";
import { GetCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, vetSk, userSk, vetEmailPk, userEmailPk, tokenPk, tokenSk, emailGsiPk } from "../database/keys.js";

function emailConflictError() {
  const err = new Error("email_taken");
  err.code = "23505"; // mismo codigo que usaba el driver de Postgres, para no tocar authService.js
  return err;
}

export async function createVeterinariaConUsuario({ veterinaria, usuario }) {
  const veterinariaId = crypto.randomUUID();
  const usuarioId = crypto.randomUUID();
  const now = new Date().toISOString();

  const veterinariaItem = {
    PK: vetPk(veterinariaId),
    SK: vetSk(veterinariaId),
    tipo: "VETERINARIA",
    id: veterinariaId,
    nombre: veterinaria.nombre,
    email: veterinaria.email,
    telefono: veterinaria.telefono ?? null,
    direccion: veterinaria.direccion ?? null,
    activo: true,
    createdAt: now,
  };

  const usuarioItem = {
    PK: vetPk(veterinariaId),
    SK: userSk(usuarioId),
    tipo: "USUARIO",
    id: usuarioId,
    veterinariaId,
    nombre: usuario.nombre,
    email: usuario.email,
    passwordHash: usuario.passwordHash,
    activo: true,
    createdAt: now,
    GSI1PK: emailGsiPk(usuario.email),
    GSI1SK: userSk(usuarioId),
  };

  try {
    await dynamo.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: TABLE,
              Item: { PK: vetEmailPk(veterinaria.email), SK: vetEmailPk(veterinaria.email) },
              ConditionExpression: "attribute_not_exists(PK)",
            },
          },
          {
            Put: {
              TableName: TABLE,
              Item: { PK: userEmailPk(usuario.email), SK: userEmailPk(usuario.email) },
              ConditionExpression: "attribute_not_exists(PK)",
            },
          },
          { Put: { TableName: TABLE, Item: veterinariaItem } },
          { Put: { TableName: TABLE, Item: usuarioItem } },
        ],
      })
    );
  } catch (err) {
    if (err.name === "TransactionCanceledException") {
      throw emailConflictError();
    }
    throw err;
  }

  return {
    veterinaria: {
      id: veterinariaId,
      nombre: veterinariaItem.nombre,
      email: veterinariaItem.email,
      telefono: veterinariaItem.telefono,
      direccion: veterinariaItem.direccion,
      activo: true,
      created_at: now,
    },
    usuario: {
      id: usuarioId,
      veterinaria_id: veterinariaId,
      nombre: usuarioItem.nombre,
      email: usuarioItem.email,
      activo: true,
      created_at: now,
    },
  };
}

function usuarioConVeterinaria(usuarioItem, veterinariaItem) {
  return {
    id: usuarioItem.id,
    veterinaria_id: usuarioItem.veterinariaId,
    nombre: usuarioItem.nombre,
    email: usuarioItem.email,
    password_hash: usuarioItem.passwordHash,
    activo: usuarioItem.activo,
    veterinaria_nombre: veterinariaItem?.nombre,
    veterinaria_email: veterinariaItem?.email,
  };
}

export async function findUsuarioByEmailConVeterinaria(email) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI1",
      KeyConditionExpression: "GSI1PK = :pk",
      ExpressionAttributeValues: { ":pk": emailGsiPk(email) },
      Limit: 1,
    })
  );
  const usuarioItem = result.Items?.[0];
  if (!usuarioItem) return null;

  const veterinariaResult = await dynamo.send(
    new GetCommand({ TableName: TABLE, Key: { PK: vetPk(usuarioItem.veterinariaId), SK: vetSk(usuarioItem.veterinariaId) } })
  );
  return usuarioConVeterinaria(usuarioItem, veterinariaResult.Item);
}

export async function findUsuarioConVeterinariaById({ usuarioId, veterinariaId }) {
  const [usuarioResult, veterinariaResult] = await Promise.all([
    dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: userSk(usuarioId) } })),
    dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: vetSk(veterinariaId) } })),
  ]);
  if (!usuarioResult.Item) return null;
  return usuarioConVeterinaria(usuarioResult.Item, veterinariaResult.Item);
}

export async function findUsuarioActivoById({ usuarioId, veterinariaId }) {
  const result = await dynamo.send(
    new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: userSk(usuarioId) } })
  );
  if (!result.Item) return null;
  return { id: result.Item.id, veterinaria_id: result.Item.veterinariaId, activo: result.Item.activo };
}

export async function saveRefreshToken({ usuarioId, veterinariaId, tokenHash, expiresAt }) {
  await dynamo.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: TABLE,
            Item: {
              PK: tokenPk(tokenHash),
              SK: tokenSk(tokenHash),
              tipo: "REFRESH_TOKEN",
              usuarioId,
              veterinariaId,
              expiresAt: expiresAt.toISOString(),
              revokedAt: null,
              createdAt: new Date().toISOString(),
            },
          },
        },
      ],
    })
  );
  return tokenHash;
}

export async function findActiveRefreshToken(tokenHash) {
  const result = await dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: tokenPk(tokenHash), SK: tokenSk(tokenHash) } }));
  const item = result.Item;
  if (!item) return null;
  return {
    id: tokenHash,
    usuario_id: item.usuarioId,
    veterinaria_id: item.veterinariaId,
    expires_at: item.expiresAt,
    revoked_at: item.revokedAt,
  };
}

export async function revokeRefreshToken(tokenHash) {
  await dynamo.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { PK: tokenPk(tokenHash), SK: tokenSk(tokenHash) },
      UpdateExpression: "SET revokedAt = :now",
      ExpressionAttributeValues: { ":now": new Date().toISOString() },
    })
  );
}
