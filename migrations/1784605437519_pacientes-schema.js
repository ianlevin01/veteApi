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
  pgm.createTable("duenios", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    nombre: { type: "varchar(150)", notNull: true },
    telefono: { type: "varchar(50)" },
    email: { type: "varchar(150)" },
    direccion: { type: "varchar(255)" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("duenios", "veterinaria_id");
  pgm.createIndex("duenios", "nombre");

  pgm.createTable("pacientes", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    duenio_id: {
      type: "integer",
      notNull: true,
      references: "duenios",
      onDelete: "cascade",
    },
    nombre: { type: "varchar(150)", notNull: true },
    especie: { type: "varchar(50)", notNull: true },
    raza: { type: "varchar(100)" },
    sexo: { type: "varchar(20)" },
    fecha_nacimiento: { type: "date" },
    peso: { type: "numeric(6,2)" },
    color: { type: "varchar(100)" },
    esterilizado: { type: "boolean", notNull: true, default: false },
    microchip: { type: "varchar(100)" },
    activo: { type: "boolean", notNull: true, default: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("pacientes", "veterinaria_id");
  pgm.createIndex("pacientes", "duenio_id");
  pgm.createIndex("pacientes", "nombre");

  pgm.createTable("historias_clinicas", {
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
    usuario_id: {
      type: "integer",
      references: "usuarios",
      onDelete: "set null",
    },
    fecha: { type: "date", notNull: true, default: pgm.func("current_date") },
    motivo_consulta: { type: "varchar(255)", notNull: true },
    diagnostico: { type: "text" },
    tratamiento: { type: "text" },
    observaciones: { type: "text" },
    peso_registrado: { type: "numeric(6,2)" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("historias_clinicas", "veterinaria_id");
  pgm.createIndex("historias_clinicas", "paciente_id");

  pgm.createTable("alertas", {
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
    usuario_id: {
      type: "integer",
      references: "usuarios",
      onDelete: "set null",
    },
    descripcion: { type: "varchar(255)", notNull: true },
    fecha_vencimiento: { type: "date", notNull: true },
    estado: { type: "varchar(20)", notNull: true, default: "pendiente" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("alertas", "veterinaria_id");
  pgm.createIndex("alertas", "paciente_id");
  pgm.createIndex("alertas", "fecha_vencimiento");
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable("alertas");
  pgm.dropTable("historias_clinicas");
  pgm.dropTable("pacientes");
  pgm.dropTable("duenios");
};
