/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
  // alertas deja de ser un recordatorio con vencimiento y pasa a ser un dato de riesgo simple
  pgm.dropColumns("alertas", ["fecha_vencimiento", "estado"]);

  // historias_clinicas: renombrar campos y volver anamnesis obligatoria
  pgm.sql("UPDATE historias_clinicas SET observaciones = '' WHERE observaciones IS NULL");
  pgm.renameColumn("historias_clinicas", "observaciones", "anamnesis");
  pgm.renameColumn("historias_clinicas", "diagnostico", "diagnostico_presuntivo");
  pgm.alterColumn("historias_clinicas", "anamnesis", { notNull: true });

  // catalogo de tipos/items de recordatorio, por veterinaria
  pgm.createTable("recordatorio_items", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    tipo: { type: "varchar(20)", notNull: true },
    nombre: { type: "varchar(150)", notNull: true },
    plazo_cantidad: { type: "integer", notNull: true },
    plazo_unidad: { type: "varchar(10)", notNull: true },
    activo: { type: "boolean", notNull: true, default: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("recordatorio_items", "veterinaria_id");
  pgm.createIndex("recordatorio_items", ["veterinaria_id", "tipo"]);
  pgm.addConstraint("recordatorio_items", "recordatorio_items_tipo_check", "CHECK (tipo IN ('vacuna', 'medicamento'))");
  pgm.addConstraint(
    "recordatorio_items",
    "recordatorio_items_plazo_unidad_check",
    "CHECK (plazo_unidad IN ('dia', 'semana', 'mes', 'anio'))"
  );

  // registro historico de cada vacuna/medicamento aplicado en una consulta puntual
  pgm.createTable("historia_clinica_items", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    historia_id: {
      type: "integer",
      notNull: true,
      references: "historias_clinicas",
      onDelete: "cascade",
    },
    item_id: {
      type: "integer",
      notNull: true,
      references: "recordatorio_items",
      onDelete: "restrict",
    },
    fecha_aplicacion: { type: "date", notNull: true },
    plazo_cantidad: { type: "integer", notNull: true },
    plazo_unidad: { type: "varchar(10)", notNull: true },
    fecha_vencimiento: { type: "date", notNull: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("historia_clinica_items", "historia_id");
  pgm.createIndex("historia_clinica_items", "item_id");

  // estado actual (mas reciente) del recordatorio de cada paciente para cada item del catalogo
  pgm.createTable("recordatorios", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    paciente_id: {
      type: "integer",
      notNull: true,
      references: "pacientes",
      onDelete: "cascade",
    },
    item_id: {
      type: "integer",
      notNull: true,
      references: "recordatorio_items",
      onDelete: "restrict",
    },
    fecha_aplicacion: { type: "date", notNull: true },
    plazo_cantidad: { type: "integer", notNull: true },
    plazo_unidad: { type: "varchar(10)", notNull: true },
    fecha_vencimiento: { type: "date", notNull: true },
    historia_clinica_item_id: {
      type: "integer",
      references: "historia_clinica_items",
      onDelete: "set null",
    },
    updated_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("recordatorios", "veterinaria_id");
  pgm.createIndex("recordatorios", "paciente_id");
  pgm.createIndex("recordatorios", "fecha_vencimiento");
  pgm.addConstraint("recordatorios", "recordatorios_paciente_item_unique", "UNIQUE (paciente_id, item_id)");

  // adjuntos (S3) asociados a una consulta
  pgm.createTable("adjuntos", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    historia_id: {
      type: "integer",
      notNull: true,
      references: "historias_clinicas",
      onDelete: "cascade",
    },
    usuario_id: {
      type: "integer",
      references: "usuarios",
      onDelete: "set null",
    },
    s3_key: { type: "varchar(500)", notNull: true },
    nombre_archivo: { type: "varchar(255)", notNull: true },
    content_type: { type: "varchar(100)", notNull: true },
    tamano_bytes: { type: "integer" },
    subido: { type: "boolean", notNull: true, default: false },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("adjuntos", "historia_id");
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable("adjuntos");
  pgm.dropTable("recordatorios");
  pgm.dropTable("historia_clinica_items");
  pgm.dropTable("recordatorio_items");

  pgm.alterColumn("historias_clinicas", "anamnesis", { notNull: false });
  pgm.renameColumn("historias_clinicas", "diagnostico_presuntivo", "diagnostico");
  pgm.renameColumn("historias_clinicas", "anamnesis", "observaciones");

  pgm.addColumns("alertas", {
    fecha_vencimiento: { type: "date" },
    estado: { type: "varchar(20)", default: "pendiente" },
  });
};
