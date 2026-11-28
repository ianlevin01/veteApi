import { DeleteCommand, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo, TABLE } from "../database/dynamoClient.js";
import { vetPk, pacienteSk, recordatorioSkPrefix, idGsiPk } from "../database/keys.js";

// Los recordatorios de medicamentos que quedaron guardados de antes ya no se muestran.
function soloVacunas(items) {
  return (items ?? []).filter((item) => item.tipoItem === "vacuna");
}

async function enriquecerConPaciente(items, veterinariaId) {
  const pacienteIds = [...new Set(items.map((item) => item.pacienteId))];
  const pacientes = await Promise.all(
    pacienteIds.map((id) => dynamo.send(new GetCommand({ TableName: TABLE, Key: { PK: vetPk(veterinariaId), SK: pacienteSk(id) } })))
  );
  const porId = new Map(pacientes.map((r) => [r.Item?.id, r.Item]));

  return items.map((item) => {
    const paciente = porId.get(item.pacienteId);
    return {
      id: item.id,
      fecha_aplicacion: item.fechaAplicacion,
      plazo_cantidad: item.plazoCantidad,
      plazo_unidad: item.plazoUnidad,
      fecha_vencimiento: item.fechaVencimiento,
      updated_at: item.updatedAt,
      paciente_id: item.pacienteId,
      paciente_nombre: paciente?.nombre,
      duenio_nombre: paciente?.duenioNombre,
      item_id: item.itemId,
      tipo: item.tipoItem,
      item_nombre: item.nombreItem,
    };
  });
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": recordatorioSkPrefix(pacienteId) },
    })
  );
  const items = soloVacunas(result.Items).sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
  return enriquecerConPaciente(items, veterinariaId);
}

export async function listByVeterinaria({ veterinariaId }) {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
      FilterExpression: "tipo = :tipo",
      ExpressionAttributeValues: { ":pk": vetPk(veterinariaId), ":prefix": "PACIENTE#", ":tipo": "RECORDATORIO" },
    })
  );
  const items = soloVacunas(result.Items).sort((a, b) => a.fechaVencimiento.localeCompare(b.fechaVencimiento));
  return enriquecerConPaciente(items, veterinariaId);
}

export async function remove({ id, veterinariaId }) {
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
  if (!item || item.PK !== vetPk(veterinariaId)) return false;

  await dynamo.send(new DeleteCommand({ TableName: TABLE, Key: { PK: item.PK, SK: item.SK } }));
  return true;
}
