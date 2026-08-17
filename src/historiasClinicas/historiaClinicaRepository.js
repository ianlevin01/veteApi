import { pool } from "../database/pool.js";

async function recalcularRecordatorio(client, { veterinariaId, pacienteId, itemId }) {
  const ultima = await client.query(
    `SELECT hci.id, hci.fecha_aplicacion, hci.plazo_cantidad, hci.plazo_unidad, hci.fecha_vencimiento
     FROM historia_clinica_items hci
     JOIN historias_clinicas hc ON hc.id = hci.historia_id
     WHERE hc.paciente_id = $1 AND hci.item_id = $2
     ORDER BY hci.fecha_aplicacion DESC, hci.id DESC
     LIMIT 1`,
    [pacienteId, itemId]
  );
  const fila = ultima.rows[0];

  if (!fila) {
    await client.query(`DELETE FROM recordatorios WHERE paciente_id = $1 AND item_id = $2`, [pacienteId, itemId]);
    return;
  }

  await client.query(
    `INSERT INTO recordatorios
       (veterinaria_id, paciente_id, item_id, fecha_aplicacion, plazo_cantidad, plazo_unidad, fecha_vencimiento, historia_clinica_item_id, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
     ON CONFLICT (paciente_id, item_id) DO UPDATE
       SET fecha_aplicacion = EXCLUDED.fecha_aplicacion,
           plazo_cantidad = EXCLUDED.plazo_cantidad,
           plazo_unidad = EXCLUDED.plazo_unidad,
           fecha_vencimiento = EXCLUDED.fecha_vencimiento,
           historia_clinica_item_id = EXCLUDED.historia_clinica_item_id,
           updated_at = now()`,
    [
      veterinariaId,
      pacienteId,
      itemId,
      fila.fecha_aplicacion,
      fila.plazo_cantidad,
      fila.plazo_unidad,
      fila.fecha_vencimiento,
      fila.id,
    ]
  );
}

async function insertarItems(client, { veterinariaId, historiaId, items }) {
  for (const item of items) {
    await client.query(
      `INSERT INTO historia_clinica_items
         (veterinaria_id, historia_id, item_id, fecha_aplicacion, plazo_cantidad, plazo_unidad, fecha_vencimiento)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [veterinariaId, historiaId, item.itemId, item.fechaAplicacion, item.plazoCantidad, item.plazoUnidad, item.fechaVencimiento]
    );
  }
}

export async function crearConItems({
  veterinariaId,
  pacienteId,
  usuarioId,
  fecha,
  motivoConsulta,
  diagnosticoPresuntivo,
  tratamiento,
  anamnesis,
  pesoRegistrado,
  items,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const historiaResult = await client.query(
      `INSERT INTO historias_clinicas
         (veterinaria_id, paciente_id, usuario_id, fecha, motivo_consulta, diagnostico_presuntivo, tratamiento, anamnesis, peso_registrado)
       VALUES ($1, $2, $3, COALESCE($4, CURRENT_DATE), $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        veterinariaId,
        pacienteId,
        usuarioId,
        fecha ?? null,
        motivoConsulta,
        diagnosticoPresuntivo ?? null,
        tratamiento ?? null,
        anamnesis,
        pesoRegistrado ?? null,
      ]
    );
    const historiaId = historiaResult.rows[0].id;

    await insertarItems(client, { veterinariaId, historiaId, items });
    for (const item of items) {
      await recalcularRecordatorio(client, { veterinariaId, pacienteId, itemId: item.itemId });
    }

    await client.query("COMMIT");
    return findByIdConItems({ id: historiaId, veterinariaId });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function actualizarConItems({
  id,
  veterinariaId,
  pacienteId,
  fecha,
  motivoConsulta,
  diagnosticoPresuntivo,
  tratamiento,
  anamnesis,
  pesoRegistrado,
  items,
}) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const previos = await client.query(`SELECT item_id FROM historia_clinica_items WHERE historia_id = $1`, [id]);
    const itemIdsPrevios = previos.rows.map((r) => r.item_id);

    const historiaResult = await client.query(
      `UPDATE historias_clinicas
       SET fecha = COALESCE($3, fecha), motivo_consulta = $4, diagnostico_presuntivo = $5,
           tratamiento = $6, anamnesis = $7, peso_registrado = $8
       WHERE id = $1 AND veterinaria_id = $2
       RETURNING id`,
      [
        id,
        veterinariaId,
        fecha ?? null,
        motivoConsulta,
        diagnosticoPresuntivo ?? null,
        tratamiento ?? null,
        anamnesis,
        pesoRegistrado ?? null,
      ]
    );
    if (!historiaResult.rows[0]) {
      await client.query("ROLLBACK");
      return null;
    }

    await client.query(`DELETE FROM historia_clinica_items WHERE historia_id = $1`, [id]);
    await insertarItems(client, { veterinariaId, historiaId: id, items });

    const itemIdsAfectados = [...new Set([...itemIdsPrevios, ...items.map((i) => i.itemId)])];
    for (const itemId of itemIdsAfectados) {
      await recalcularRecordatorio(client, { veterinariaId, pacienteId, itemId });
    }

    await client.query("COMMIT");
    return findByIdConItems({ id, veterinariaId });
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function eliminarConRecalculo({ id, veterinariaId, pacienteId }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const previos = await client.query(`SELECT item_id FROM historia_clinica_items WHERE historia_id = $1`, [id]);
    const itemIdsAfectados = previos.rows.map((r) => r.item_id);

    const result = await client.query(
      `DELETE FROM historias_clinicas WHERE id = $1 AND veterinaria_id = $2 RETURNING id`,
      [id, veterinariaId]
    );
    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return false;
    }

    for (const itemId of itemIdsAfectados) {
      await recalcularRecordatorio(client, { veterinariaId, pacienteId, itemId });
    }

    await client.query("COMMIT");
    return true;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function belongsToPaciente({ id, veterinariaId, pacienteId }) {
  const result = await pool.query(
    `SELECT id FROM historias_clinicas WHERE id = $1 AND veterinaria_id = $2 AND paciente_id = $3`,
    [id, veterinariaId, pacienteId]
  );
  return Boolean(result.rows[0]);
}

export async function listByPaciente({ veterinariaId, pacienteId }) {
  const result = await pool.query(
    `SELECT id, fecha, motivo_consulta, diagnostico_presuntivo, tratamiento, anamnesis, peso_registrado, created_at
     FROM historias_clinicas
     WHERE veterinaria_id = $1 AND paciente_id = $2
     ORDER BY fecha DESC, created_at DESC`,
    [veterinariaId, pacienteId]
  );
  return result.rows;
}

export async function findByIdConItems({ id, veterinariaId }) {
  const historiaResult = await pool.query(
    `SELECT id, paciente_id, fecha, motivo_consulta, diagnostico_presuntivo, tratamiento, anamnesis, peso_registrado, created_at
     FROM historias_clinicas
     WHERE id = $1 AND veterinaria_id = $2`,
    [id, veterinariaId]
  );
  const historia = historiaResult.rows[0];
  if (!historia) {
    return null;
  }

  const itemsResult = await pool.query(
    `SELECT hci.id, hci.item_id, hci.fecha_aplicacion, hci.plazo_cantidad, hci.plazo_unidad, hci.fecha_vencimiento,
            ri.tipo, ri.nombre
     FROM historia_clinica_items hci
     JOIN recordatorio_items ri ON ri.id = hci.item_id
     WHERE hci.historia_id = $1
     ORDER BY hci.id ASC`,
    [id]
  );

  return { ...historia, items: itemsResult.rows };
}
