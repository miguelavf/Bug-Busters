// Cargamos las variables del archivo .env (si existe) para no dejar contraseñas escritas en el código.
require("dotenv").config();
// fs permite leer init.sql y path permite encontrar ese archivo según dónde se ejecute el backend.
const fs = require("fs");
const path = require("path");

// Importamos Pool del paquete "pg" (driver oficial de PostgreSQL para Node.js).
// Usamos Pool porque un servidor HTTP recibe muchas requests y el pool reutiliza las conexiones a la base de datos en lugar de abrir y cerrar una nueva en cada pedido.
const { Pool } = require("pg");



const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
      // En caso de que no existan las variables de env usamos las defaults
        host: process.env.PGHOST || "localhost",
        port: Number(process.env.PGPORT || 5432),
        user: process.env.PGUSER || "postgres",
        password: process.env.PGPASSWORD || "postgres",
        database: process.env.PGDATABASE || "parrilla",
      }
);

// Comprueba si existe la tabla principal y, en una base nueva, ejecuta init.sql una sola vez.
async function inicializarEsquema() {
  // to_regclass devuelve el nombre de la tabla si existe y NULL si todavía no fue creada.
  const esquema = await pool.query("SELECT to_regclass('public.menu') AS tabla");
  // Si la tabla principal existe, se conserva la base actual y no se vuelven a insertar datos.
  if (esquema.rows[0].tabla) return;

  // Se admiten una ruta configurada manualmente y las rutas locales usadas por desarrollo o Docker.
  const rutasPosibles = [
    process.env.DATABASE_SCHEMA_FILE,
    path.join(__dirname, "init.sql"),
    path.join(__dirname, "..", "Base-de-datos", "init.sql"),
  ].filter(Boolean);

  // Busca el primer archivo disponible; así el mismo código funciona en desarrollo y en el contenedor.
  const archivoEsquema = rutasPosibles.find((ruta) => fs.existsSync(ruta));
  if (!archivoEsquema) {
    throw new Error("No se encontró Base-de-datos/init.sql para inicializar el backend");
  }

  // Lee todo init.sql antes de enviarlo a PostgreSQL.
  const sql = fs.readFileSync(archivoEsquema, "utf8");
  // BEGIN, COMMIT y ROLLBACK hacen que las tablas y los datos se creen como una operación completa.
  await pool.query("BEGIN");
  try {
    await pool.query(sql);
    await pool.query("COMMIT");
    // Confirma en los logs que una base nueva recibió el esquema.
    console.log("Esquema de la base de datos inicializado");
  } catch (err) {
    // Si init.sql falla, deshace todos los cambios parciales.
    await pool.query("ROLLBACK");
    throw err;
  }
}

module.exports = pool;
// Exporta la función junto al pool para que index.js pueda inicializar la base antes de abrir el servidor.
module.exports.inicializarEsquema = inicializarEsquema;
