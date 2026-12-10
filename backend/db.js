// Cargamos las variables del archivo .env (si existe) para no dejar contraseñas escritas en el código.
require("dotenv").config();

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

module.exports = pool;
