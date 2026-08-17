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
  pgm.createTable("veterinarias", {
    id: "id",
    nombre: { type: "varchar(150)", notNull: true },
    email: { type: "varchar(150)", notNull: true, unique: true },
    telefono: { type: "varchar(50)" },
    direccion: { type: "varchar(255)" },
    activo: { type: "boolean", notNull: true, default: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });

  pgm.createTable("usuarios", {
    id: "id",
    veterinaria_id: {
      type: "integer",
      notNull: true,
      references: "veterinarias",
      onDelete: "cascade",
    },
    nombre: { type: "varchar(150)", notNull: true },
    email: { type: "varchar(150)", notNull: true, unique: true },
    password_hash: { type: "varchar(255)", notNull: true },
    activo: { type: "boolean", notNull: true, default: true },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("usuarios", "veterinaria_id");

  pgm.createTable("refresh_tokens", {
    id: "id",
    usuario_id: {
      type: "integer",
      notNull: true,
      references: "usuarios",
      onDelete: "cascade",
    },
    token_hash: { type: "varchar(255)", notNull: true },
    expires_at: { type: "timestamptz", notNull: true },
    revoked_at: { type: "timestamptz" },
    created_at: { type: "timestamptz", notNull: true, default: pgm.func("now()") },
  });
  pgm.createIndex("refresh_tokens", "usuario_id");
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable("refresh_tokens");
  pgm.dropTable("usuarios");
  pgm.dropTable("veterinarias");
};
