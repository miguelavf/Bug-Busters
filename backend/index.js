const express = require("express");
const cors = require("cors");
const pool = require("./db");
// Se extrae del pool la función que crea las tablas y datos cuando la base está vacía.
const inicializarEsquema = pool.inicializarEsquema;

// express() crea la aplicación servidor.
const app = express();

// Puerto donde escucha el backend: en desarrollo usamos 3000.
// Además frontend/menu.js apunta a http://localhost:3000/api/comidas.
const port = Number(process.env.PORT) || 3000;


// --- MIDDLEWARES ---

// cors() permite que el navegador acepte respuestas cuando el front se abre desde otro puerto (ej. Live Server).
app.use(cors());

// express.json() lee el body de las requests (POST, PUT, PATCH) cuando viene en formato JSON y lo guarda como objeto JavaScript en req.body.
app.use(express.json());

// Si el cliente manda un JSON mal escrito, respondemos 400 Bad Request en lugar de 500.
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "El JSON enviado en el body no es válido" });
  }
  return next(err);
});

// --- FUNCIONES AUXILIARES ---

// Valida que el :id de la URL sea un número entero positivo antes de consultar PostgreSQL.
function parseId(rawId) {
  const num = Number(rawId);
  return /^\d+$/.test(String(rawId)) && Number.isInteger(num) && num > 0 ? num : null;
}

// Traduce errores de PostgreSQL a status codes HTTP honestos.
function responderErrorDb(res, err) {
  if (err.code === "23505") {
    // 23505 = violación de UNIQUE (ej. DNI repetido, código de reserva duplicado).
    const mensajeUnique =
      err.constraint === "empleados_dni_key"
        ? "Ya existe un empleado registrado con ese DNI"
        : "Ya existe un registro con ese dato único";
    return res.status(409).json({ error: mensajeUnique, detalle: err.detail });
  }
  if (err.code === "23514") {
    // 23514 = violación de CHECK constraint definido en init.sql.
    return res.status(400).json({
      error: "Algún dato no cumple con las reglas de validación de la base de datos",
      detalle: err.constraint || err.detail,
    });
  }
  if (err.code === "23503") {
    // 23503 = violación de FOREIGN KEY (ej. menu_id o mesa_id no existe).
    return res.status(400).json({ error: "El registro relacionado (FK) no existe", detalle: err.detail });
  }
  if (err.code === "23502" || err.code === "22P02" || err.code === "22007") {
    // NOT NULL o formato inválido (ej. texto donde va un número o fecha).
    return res.status(400).json({ error: "Faltan datos o tienen formato inválido", detalle: err.message });
  }
  console.error("Error de base de datos:", err);
  return res.status(500).json({ error: "Error interno al consultar la base de datos" });
}

// Adapta las filas de la tabla "menu" para que el frontend (menu.js) reciba "imagen_url_comida" apuntando al servidor y "precio" como número.
function formatearPlato(row, req) {
  const host = req.get("host");
  const imagen =
    row.imagen_url && row.imagen_url.startsWith("/") && host
      ? `${req.protocol}://${host}${row.imagen_url}`
      : row.imagen_url;
  return {
    ...row,
    precio: Number(row.precio),
    imagen_url_comida: imagen,
  };
}

/**
 * Registra automáticamente las rutas REST (GET, POST, PUT, PATCH, DELETE) para una tabla.
 * En REST , la URL nombra el recurso (sustantivo en plural) y el método HTTP indica la acción:
 * - GET    /recurso      -> listar todos
 * - GET    /recurso/:id  -> obtener uno
 * - POST   /recurso      -> crear (devuelve 201 Created)
 * - PUT    /recurso/:id  -> reemplazar completo (devuelve 200 OK)
 * - PATCH  /recurso/:id  -> modificar algunos campos (devuelve 200 OK)
 * - DELETE /recurso/:id  -> eliminar (devuelve 200 OK)
 */
function registrarCrud(paths, { tabla, camposRequeridos, camposOpcionales = [], selectAllSql, orderBy = "id ASC", mapRow, prepararBody, validar }) {
  const todosLosCampos = [...camposRequeridos, ...camposOpcionales];

  paths.forEach((basePath) => {
    // 1. GET /api/recurso -> Pedir todos los registros (con filtros opcionales por query string)
    app.get(basePath, async (req, res) => {
      try {
        const result = selectAllSql
          ? await selectAllSql(req)
          : await pool.query(`SELECT * FROM ${tabla} ORDER BY ${orderBy}`);
        const filas = mapRow ? result.rows.map((r) => mapRow(r, req)) : result.rows;
        return res.status(200).json(filas);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    // 2. GET /api/recurso/:id -> Pedir un registro puntual por ID
    app.get(`${basePath}/:id`, async (req, res) => {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "El ID debe ser un entero positivo" });

      try {
        const result = await pool.query(`SELECT * FROM ${tabla} WHERE id = $1`, [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: "Registro no encontrado" });
        const fila = mapRow ? mapRow(result.rows[0], req) : result.rows[0];
        return res.status(200).json(fila);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    // 3. POST /api/recurso -> Crear un registro nuevo en la base de datos (201 Created)
    app.post(basePath, async (req, res) => {
      try {
        const body = prepararBody ? prepararBody({ ...req.body }, true) : { ...req.body };

        const faltantes = camposRequeridos.filter(
          (c) => body[c] === undefined || body[c] === null || body[c] === ""
        );
        if (faltantes.length > 0) {
          return res.status(400).json({ error: `Faltan campos obligatorios: ${faltantes.join(", ")}` });
        }

        if (validar) {
          const msgError = await validar(body, false);
          if (msgError) return res.status(msgError.status).json({ error: msgError.mensaje });
        }

        const camposPresentes = todosLosCampos.filter((c) => body[c] !== undefined);
        const valores = camposPresentes.map((c) => body[c]);
        const placeholders = camposPresentes.map((_, i) => `$${i + 1}`).join(", ");

        const sql = `INSERT INTO ${tabla} (${camposPresentes.join(", ")}) VALUES (${placeholders}) RETURNING *`;
        const result = await pool.query(sql, valores);
        const creado = mapRow ? mapRow(result.rows[0], req) : result.rows[0];
        return res.status(201).json(creado);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    // 4. PUT /api/recurso/:id -> Reemplazar un registro completo
    app.put(`${basePath}/:id`, async (req, res) => {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "El ID debe ser un entero positivo" });

      try {
        const body = prepararBody ? prepararBody({ ...req.body }, false) : { ...req.body };
        const faltantes = camposRequeridos.filter(
          (c) => body[c] === undefined || body[c] === null || body[c] === ""
        );
        if (faltantes.length > 0) {
          return res.status(400).json({ error: `PUT requiere todos los campos: ${faltantes.join(", ")}` });
        }

        if (validar) {
          const msgError = await validar(body, false, id);
          if (msgError) return res.status(msgError.status).json({ error: msgError.mensaje });
        }

        const valores = todosLosCampos.map((c) => (body[c] === undefined ? null : body[c]));
        const asignaciones = todosLosCampos.map((c, i) => `${c} = $${i + 1}`).join(", ");
        valores.push(id);

        const sql = `UPDATE ${tabla} SET ${asignaciones} WHERE id = $${valores.length} RETURNING *`;
        const result = await pool.query(sql, valores);
        if (result.rows.length === 0) return res.status(404).json({ error: "Registro no encontrado" });
        const actualizado = mapRow ? mapRow(result.rows[0], req) : result.rows[0];
        return res.status(200).json(actualizado);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    // 5. PATCH /api/recurso/:id -> Modificar solo los campos enviados en el body
    app.patch(`${basePath}/:id`, async (req, res) => {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "El ID debe ser un entero positivo" });

      try {
        const body = prepararBody ? prepararBody({ ...req.body }, false) : { ...req.body };

        if (validar) {
          const msgError = await validar(body, true, id);
          if (msgError) return res.status(msgError.status).json({ error: msgError.mensaje });
        }

        const camposAEditar = todosLosCampos.filter((c) => body[c] !== undefined);
        if (camposAEditar.length === 0) {
          return res.status(400).json({ error: "Debés enviar al menos un campo para modificar" });
        }

        const valores = camposAEditar.map((c) => body[c]);
        const asignaciones = camposAEditar.map((c, i) => `${c} = $${i + 1}`).join(", ");
        valores.push(id);

        const sql = `UPDATE ${tabla} SET ${asignaciones} WHERE id = $${valores.length} RETURNING *`;
        const result = await pool.query(sql, valores);
        if (result.rows.length === 0) return res.status(404).json({ error: "Registro no encontrado" });
        const actualizado = mapRow ? mapRow(result.rows[0], req) : result.rows[0];
        return res.status(200).json(actualizado);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    // 6. DELETE /api/recurso/:id -> Eliminar un registro
    app.delete(`${basePath}/:id`, async (req, res) => {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "El ID debe ser un entero positivo" });

      try {
        const result = await pool.query(`DELETE FROM ${tabla} WHERE id = $1 RETURNING *`, [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: "Registro no encontrado" });
        const eliminado = mapRow ? mapRow(result.rows[0], req) : result.rows[0];
        return res.status(200).json({ mensaje: "Eliminado correctamente", eliminado });
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });
  });
}

// --- ENDPOINT DE SALUD (verifica si responde PostgreSQL) ---
app.get("/api/health", async (req, res) => {
  try {
    // Confirma que PostgreSQL acepta consultas.
    await pool.query("SELECT 1");
    // Comprueba por separado si el esquema necesario ya fue creado.
    const esquema = await pool.query("SELECT to_regclass('public.menu') AS tabla");
    if (!esquema.rows[0].tabla) {
      // 503 indica que el servicio funciona, pero todavía no tiene la estructura requerida.
      return res.status(503).json({ status: "error", database: "schema_missing" });
    }
    return res.status(200).json({ status: "ok", database: "connected" });
  } catch (err) {
    return res.status(500).json({ status: "error", database: "disconnected" });
  }
});

// --- REGISTRO DE TODAS LAS TABLAS DE Base-de-datos/init.sql ---

// 1. MENU (montado en /api/menu y /api/comidas para compatibilidad directa con frontend/menu.js)
registrarCrud(["/api/menu", "/api/comidas"], {
  tabla: "menu",
  camposRequeridos: ["nombre", "precio", "categoria", "descripcion", "tiempo_espera", "plato_para", "imagen_url", "disponible"],
  mapRow: formatearPlato,
  prepararBody: (body) => {
    if (body.imagen_url === undefined && body.imagen_url_comida !== undefined) {
      body.imagen_url = body.imagen_url_comida;
    }
    return body;
  },
});

// 2. RECETAS
registrarCrud(["/api/recetas"], {
  tabla: "recetas",
  camposRequeridos: ["menu_id", "tiempo_preparacion", "ingredientes", "cantidad_porciones", "pasos_elaboracion"],
  camposOpcionales: ["autor_nombre"],
});

// 3. MESAS (ordenadas por número de mesa)
registrarCrud(["/api/mesas"], {
  tabla: "mesas",
  camposRequeridos: ["numero", "capacidad", "estado", "sector", "en_servicio", "es_vip"],
  camposOpcionales: ["observaciones"],
  orderBy: "numero ASC",
});

// 4. RESERVAS (incluye datos de la mesa por JOIN, filtro ?codigo=..., y reglas de capacidad / servicio)
registrarCrud(["/api/reservas"], {
  tabla: "reservas",
  camposRequeridos: ["mesa_id", "codigo_reserva", "nombre_cliente", "cantidad_personas", "fecha_reserva", "hora_reserva", "telefono_contacto"],
  camposOpcionales: ["observaciones_comentarios"],
  prepararBody: (body, esCreacion) => {
    // Si crean una reserva desde el formulario sin código, generamos uno único automáticamente.
    if (esCreacion && !body.codigo_reserva) {
      const anio = body.fecha_reserva ? String(body.fecha_reserva).slice(0, 4) : new Date().getFullYear();
      const random = Math.random().toString(36).substring(2, 7).toUpperCase();
      body.codigo_reserva = `${anio}-RESERVA-${random}`;
    }
    return body;
  },
  validar: async (body, esParcial, idReserva) => {
    let mesaId = body.mesa_id;
    let personas = body.cantidad_personas;

    if (esParcial && (mesaId !== undefined || personas !== undefined)) {
      const actual = await pool.query("SELECT mesa_id, cantidad_personas FROM reservas WHERE id = $1", [idReserva]);
      if (actual.rows.length === 0) return { status: 404, mensaje: "Reserva no encontrada" };
      if (mesaId === undefined) mesaId = actual.rows[0].mesa_id;
      if (personas === undefined) personas = actual.rows[0].cantidad_personas;
    }

    if (mesaId !== undefined) {
      const mesaRes = await pool.query("SELECT id, capacidad, en_servicio FROM mesas WHERE id = $1", [Number(mesaId)]);
      if (mesaRes.rows.length === 0) return { status: 404, mensaje: "La mesa seleccionada no existe" };
      const mesa = mesaRes.rows[0];
      if (!mesa.en_servicio) return { status: 409, mensaje: "Esa mesa está fuera de servicio" };
      if (personas !== undefined && Number(personas) > Number(mesa.capacidad)) {
        return { status: 400, mensaje: `La mesa admite hasta ${mesa.capacidad} personas` };
      }
    }
    return null;
  },
  selectAllSql: (req) => {
    const { codigo } = req.query;
    if (codigo) {
      return pool.query(
        `SELECT r.*, m.numero AS mesa_numero, m.sector AS mesa_sector, m.es_vip AS mesa_es_vip
         FROM reservas r
         JOIN mesas m ON m.id = r.mesa_id
         WHERE LOWER(r.codigo_reserva) = LOWER($1)
         ORDER BY r.fecha_reserva ASC, r.hora_reserva ASC`,
        [codigo]
      );
    }
    return pool.query(
      `SELECT r.*, m.numero AS mesa_numero, m.sector AS mesa_sector, m.es_vip AS mesa_es_vip
       FROM reservas r
       JOIN mesas m ON m.id = r.mesa_id
       ORDER BY r.fecha_reserva ASC, r.hora_reserva ASC`
    );
  },
});

// 5. EMPLEADOS
registrarCrud(["/api/empleados"], {
  tabla: "empleados",
  camposRequeridos: ["nombre", "dni", "telefono", "rol", "sueldo_mensual", "anio_ingreso", "cantidad_faltas"],
});

// 6. TURNOS
registrarCrud(["/api/turnos"], {
  tabla: "turnos",
  camposRequeridos: ["dia", "horario_inicio", "horario_final", "activo", "cantidad_empleados"],
  camposOpcionales: ["observaciones"],
});

// 7. RESEÑAS (incluye nombre del plato por JOIN, filtro ?menu_id=... y validación de calificación 1..10)
registrarCrud(["/api/resenias"], {
  tabla: "resenias",
  camposRequeridos: ["menu_id", "nombre_cliente", "calificacion", "fecha", "recomendada"],
  camposOpcionales: ["comentario"],
  prepararBody: (body, esCreacion) => {
    if (esCreacion && !body.fecha) {
      body.fecha = new Date().toISOString().slice(0, 10);
    }
    return body;
  },
  validar: async (body) => {
    if (body.calificacion !== undefined) {
      const calif = Number(body.calificacion);
      if (!Number.isInteger(calif) || calif < 1 || calif > 10) {
        return { status: 400, mensaje: "La calificación debe ser un número entero entre 1 y 10" };
      }
    }
    return null;
  },
  selectAllSql: (req) => {
    const { menu_id } = req.query;
    if (menu_id) {
      return pool.query(
        `SELECT r.*, m.nombre AS plato_nombre
         FROM resenias r
         JOIN menu m ON m.id = r.menu_id
         WHERE r.menu_id = $1
         ORDER BY r.fecha DESC, r.id DESC`,
        [Number(menu_id)]
      );
    }
    return pool.query(
      `SELECT r.*, m.nombre AS plato_nombre
       FROM resenias r
       JOIN menu m ON m.id = r.menu_id
       ORDER BY r.fecha DESC, r.id DESC`
    );
  },
});

// 8. EMPLEADOS_TURNOS (tabla intermedia N-M)
registrarCrud(["/api/empleados-turnos"], {
  tabla: "empleados_turnos",
  camposRequeridos: ["empleado_id", "turno_id", "asistencia_empleado", "horas_extras", "feriados"],
});

// Si piden una ruta /api que no existe, respondemos 404 Not Found.
app.use("/api", (req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

// Inicializamos el esquema antes de aceptar requests y enlazamos el puerto en todas las interfaces del contenedor.
async function iniciarServidor() {
  // Si init.sql falla o no puede alcanzarse PostgreSQL, no se abre el servidor.
  await inicializarEsquema();
  // "0.0.0.0" permite que Docker publique la API fuera del contenedor.
  app.listen(port, "0.0.0.0", () => {
    console.log(`Servidor corriendo en http://localhost:${port}`);
  });
}

// El error se registra y el proceso termina si no fue posible preparar o iniciar el backend.
iniciarServidor().catch((err) => {
  console.error("No se pudo iniciar el backend:", err);
  process.exit(1);
});
