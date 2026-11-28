import crypto from "node:crypto";
import { GetCommand, QueryCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import {
  vetPk,
  historiaSk,
  historiaSkPrefix,
  historiaItemSk,
  historiaItemSkPrefix,
  recordatorioSk,
  pacienteItemGsiPk,
  fechaGsiSk,
  idGsiPk,
} from "../database/keys.js";

// Las consultas viejas guardaron anamnesis/tratamiento/diagnostico por separado; las nuevas
// guardan un unico campo historiaClinica. Al leer, si la consulta es vieja se unen los tres
// campos con titulos de seccion (sin modificar lo que hay guardado en la base).
function textoHistoriaClinica(item) {
  if (typeof item.historiaClinica === "string") return item.historiaClinica;

  const secciones = [
    ["Anamnesis", item.anamnesis],
    ["Tratamiento", item.tratamiento],
    ["Diagnóstico presuntivo", item.diagnosticoPresuntivo],
  ].filter(([, texto]) => texto && texto.trim());
  return secciones.map(([titulo, texto]) => `${titulo}: ${texto}`).join("\n\n");
}

function sanitizeHistoria(item) {
  return {
    id: item.id,
    paciente_id: item.pacienteId,
    fecha: item.fecha,
    motivo_consulta: item.motivoConsulta,
    historia_clinica: textoHistoriaClinica(item),
    cirugia: item.cirugia ?? null,
    realizada_por: item.realizadaPor ?? null,
    peso_registrado: item.pesoRegistrado,
    created_at: item.createdAt,
  };
}

function sanitizeItem(item) {
  return {
    id: item.id,
    item_id: item.itemId,
    fecha_aplicacion: item.fechaAplicacion,
    plazo_cantidad: item.plazoCantidad,
    plazo_unidad: item.plazoUnidad,
    fecha_vencimiento: item.fechaVencimiento,
    tipo: item.tipoItem,
    nombre: item.nombreItem,
  };
}

function buildHistoriaItem({
  id,
  veterinariaId,
  pacienteId,
  usuarioId,
  fecha,
  motivoConsulta,
  historiaClinica,
  cirugia,
  realizadaPor,
  pesoRegistrado,
  createdAt,
}) {
  return {
    PK: vetPk(veterinariaId),
    SK: historiaSk(pacienteId, id),
    tipo: "HISTORIA_CLINICA",
    id,
    veterinariaId,
    pacienteId,
    usuarioId,
    fecha: fecha || new Date().toISOString().slice(0, 10),
    motivoConsulta,
    historiaClinica,
    cirugia: cirugia ?? null,
    realizadaPor,
    pesoRegistrado: pesoRegistrado ?? null,
    createdAt,
  };
}

function buildHistoriaItemAplicado({ veterinariaId, historiaId, pacienteId, item, createdAt }) {
  return {
    PK: vetPk(veterinariaId),
    SK: historiaItemSk(historiaId, item.itemId),
    tipo: "HISTORIA_CLINICA_ITEM",
    id: crypto.randomUUID(),
    veterinariaId,
    historiaId,
    pacienteId,
    itemId: item.itemId,
    tipoItem: item.tipo,
    nombreItem: item.nombre,
    fechaAplicacion: item.fechaAplicacion,
    plazoCantidad: item.plazoCantidad,
    plazoUnidad: item.plazoUnidad,
    fechaVencimiento: item.fechaVencimiento,
    createdAt,
    GSI3PK: pacienteItemGsiPk(pacienteId, item.itemId),
    GSI3SK: fechaGsiSk(item.fechaAplicacion, historiaId),
  };
}

// Busca, entre las aplicaciones ya guardadas de este paciente+item (excluyendo opcionalmente
// una historia puntual) y unas "candidatas" nuevas que todavia no se escribieron, cual es la
// mas reciente por fecha de aplicacion. Reemplaza el "ORDER BY fecha_aplicacion DESC LIMIT 1" de SQL.
async function ultimaAplicacion({ pacienteId, itemId, excluirHistoriaId, candidatosExtra = [] }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      IndexName: "GSI3",
      KeyConditionExpression: "GSI3PK = :pk",
      ExpressionAttributeValues: { ":pk": pacienteItemGsiPk(pacienteId, itemId) },
    })
  );
  const existentes = (result.Items ?? []).filter((it) => it.historiaId !== excluirHistoriaId);
  const candidatos = [...existentes, ...candidatosExtra];
  if (candidatos.length === 0) return null;

  candidatos.sort(
    (a, b) => b.fechaAplicacion.localeCompare(a.fechaAplicacion) || b.createdAt.localeCompare(a.createdAt)
  );
  return candidatos[0];
}

function recordatorioWriteOp({ veterinariaId, pacienteId, itemId, ganador }) {
  const Key = { PK: vetPk(veterinariaId), SK: recordatorioSk(pacienteId, itemId) };
  if (!ganador) {
    return { Delete: { TableName: TABLE, Key } };
  }
  const id = crypto.randomUUID();
  return {
    Put: {
      TableName: TABLE,
      Item: {
        ...Key,
        tipo: "RECORDATORIO",
        id,
        veterinariaId,
        pacienteId,
        itemId,
        tipoItem: ganador.tipoItem,
        nombreItem: ganador.nombreItem,
        fechaAplicacion: ganador.fechaAplicacion,
        plazoCantidad: ganador.plazoCantidad,
        plazoUnidad: ganador.plazoUnidad,
        fechaVencimiento: ganador.fechaVencimiento,
        historiaClinicaItemId: ganador.id,
        updatedAt: new Date().toISOString(),
        GSI1PK: idGsiPk(id),
        GSI1SK: idGsiPk(id),
      },
    },
  };
}

export async function crearConItems({
  veterinariaId,
  pacienteId,
  usuarioId,
  fecha,
  motivoConsulta,
  historiaClinica,
  cirugia,
  realizadaPor,
  pesoRegistrado,
  items,
}) {
  const historiaId = crypto.randomUUID();
  const now = new Date().toISOString();
  const historiaItem = buildHistoriaItem({
    id: historiaId,
    veterinariaId,
    pacienteId,
    usuarioId,
    fecha,
    motivoConsulta,
    historiaClinica,
    cirugia,
    realizadaPor,
    pesoRegistrado,
    createdAt: now,
  });
  const itemsAplicados = items.map((item) => buildHistoriaItemAplicado({ veterinariaId, historiaId, pacienteId, item, createdAt: now }));

  const transactItems = [
    { Put: { TableName: TABLE, Item: historiaItem } },
    ...itemsAplicados.map((it) => ({ Put: { TableName: TABLE, Item: it } })),
  ];

  for (const itemId of new Set(itemsAplicados.map((it) => it.itemId))) {
    const candidatosExtra = itemsAplicados.filter((it) => it.itemId === itemId);
    const ganador = await ultimaAplicacion({ pacienteId, itemId, candidatosExtra });
    transactItems.push(recordatorioWriteOp({ veterinariaId, pacienteId, itemId, ganador }));
  }

  await dynamo.send(new TransactWriteCommand({ TransactItems: transactItems }));
  return findByIdConItems({ id: historiaId, veterinariaId, pacienteId });
}

export async function actualizarConItems({
  id,
  veterinariaId,
  pacienteId,
  fecha,
  motivoConsulta,
  historiaClinica,
  cirugia,
  realizadaPor,
  pesoRegistrado,
  items,
}) {
  const key = { PK: vetPk(veterinariaId), SK: historiaSk(pacienteId, id) };
  const existing = await dynamo.send(new GetCommand({ TableName: TABLE, Key: key }));
  if (!existing.Item) return null;

  const previosResult = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": historiaItemSkPrefix(id) },
    })
  );
  // Los medicamentos ya no se manejan: los que tenga una consulta vieja se dejan intactos
  // (ni se borran ni disparan recalculo de recordatorios), solo se editan las vacunas.
  const itemsPrevios = (previosResult.Items ?? []).filter((it) => it.tipoItem === "vacuna");

  const now = new Date().toISOString();
  const historiaItem = {
    ...existing.Item,
    fecha: fecha || existing.Item.fecha,
    motivoConsulta,
    historiaClinica,
    cirugia: cirugia ?? null,
    realizadaPor,
    pesoRegistrado: pesoRegistrado ?? null,
  };
  // Al guardar en el formato nuevo, el contenido de los 3 campos viejos ya quedo dentro de
  // historiaClinica, asi que se descartan para no dejar copias desactualizadas.
  delete historiaItem.anamnesis;
  delete historiaItem.tratamiento;
  delete historiaItem.diagnosticoPresuntivo;

  const itemsNuevos = items.map((item) => buildHistoriaItemAplicado({ veterinariaId, historiaId: id, pacienteId, item, createdAt: now }));
  const nuevosItemIds = new Set(itemsNuevos.map((it) => it.itemId));
  const aEliminar = itemsPrevios.filter((it) => !nuevosItemIds.has(it.itemId));

  const transactItems = [
    { Put: { TableName: TABLE, Item: historiaItem } },
    ...aEliminar.map((it) => ({ Delete: { TableName: TABLE, Key: { PK: it.PK, SK: it.SK } } })),
    ...itemsNuevos.map((it) => ({ Put: { TableName: TABLE, Item: it } })),
  ];

  const itemIdsAfectados = new Set([...itemsPrevios.map((it) => it.itemId), ...itemsNuevos.map((it) => it.itemId)]);
  for (const itemId of itemIdsAfectados) {
    const candidatosExtra = itemsNuevos.filter((it) => it.itemId === itemId);
    const ganador = await ultimaAplicacion({ pacienteId, itemId, excluirHistoriaId: id, candidatosExtra });
    transactItems.push(recordatorioWriteOp({ veterinariaId, pacienteId, itemId, ganador }));
  }

  await dynamo.send(new TransactWriteCommand({ TransactItems: transactItems }));
  return findByIdConItems({ id, veterinariaId, pacienteId });
}

export async function eliminarConRecalculo({ id, veterinariaId, pacienteId }) {
  const key = { PK: vetPk(veterinariaId), SK: historiaSk(pacienteId, id) };
  const existing = await dynamo.send(new GetCommand({ TableName: TABLE, Key: key }));
  if (!existing.Item) return false;

  const previosResult = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": historiaItemSkPrefix(id) },
    })
  );
  const itemsPrevios = previosResult.Items ?? [];

  const transactItems = [
    { Delete: { TableName: TABLE, Key: key } },
    ...itemsPrevios.map((it) => ({ Delete: { TableName: TABLE, Key: { PK: it.PK, SK: it.SK } } })),
  ];

  for (const itemId of new Set(itemsPrevios.map((it) => it.itemId))) {
    const ganador = await ultimaAplicacion({ pacienteId, itemId, excluirHistoriaId: id });
    transactItems.push(recordatorioWriteOp({ veterinariaId, pacienteId, itemId, ganador }));
  }

  await dynamo.send(new TransactWriteCommand({ TransactItems: transactItems }));
  return true;
}

export async function belongsToPaciente({ id, veterinariaId, pacienteId }) {
  const result = await dynamo.send(
    new GetCommand({
      TableName: TABLE,
      Key: { PK: vetPk(veterinariaId), SK: historiaSk(pacienteId, id) },
      ProjectionExpression: "id",
    })
  );
  return Boolean(result.Item);
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": historiaSkPrefix(pacienteId) },
    })
  );
  const items = (result.Items ?? []).sort(
    (a, b) => b.fecha.localeCompare(a.fecha) || b.createdAt.localeCompare(a.createdAt)
  );
  return items.map(sanitizeHistoria);
}

export async function findByIdConItems({ id, veterinariaId, pacienteId }) {
  const [historiaResult, itemsResult] = await Promise.all([
    dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: historiaSk(pacienteId, id) } })),
    dynamo.send(
      new QueryCommand({
        TableName: TABLE,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": historiaItemSkPrefix(id) },
      })
    ),
  ]);
  if (!historiaResult.Item) return null;

  const items = (itemsResult.Items ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { ...sanitizeHistoria(historiaResult.Item), items: items.map(sanitizeItem) };
}
