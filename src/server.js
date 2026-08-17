import { app } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./database/pool.js";

async function start() {
  await pool.query("SELECT 1");
  console.log("Conexion a la base de datos OK");

  app.listen(env.port, () => {
    console.log(`VeteApi escuchando en el puerto ${env.port}`);
  });
}

start().catch((err) => {
  console.error("No se pudo iniciar el servidor:", err.message);
  process.exit(1);
});
