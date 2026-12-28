const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const pool = require("./db");
const { inicializarEsquema } = pool;

const app = express();
const port = Number(process.env.PORT) || 3000;
const CLAVE_ACCESO_PERSONAL = process.env.CLAVE_ACCESO_PERSONAL || "CICLON1908";
const CLAVE_ACCESO_PEKE = process.env.CLAVE_ACCESO_PEKE || "PEKE";

app.use(cors());
app.use(express.json());

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "El JSON enviado en el body no es válido" });
  }
  return next(err);
});

function parseId(rawId) {
  const num = Number(rawId);
  return /^\d+$/.test(String(rawId)) && Number.isInteger(num) && num > 0 ? num : null;
}

function generarCodigoReservaAleatorio(longitud = 10) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(longitud);
  let out = "";
  for (let i = 0; i < longitud; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function normalizarDiaTurno(dia) {
  return String(dia || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "");
}

function normalizarHoraTurno(hora) {
  return String(hora || "").trim().slice(0, 5);
}

function responderErrorDb(res, err) {
  if (err.code === "23505") {
    let mensajeUnique = "Ya existe un registro con ese dato único";
    if (err.constraint === "empleados_dni_key") {
      mensajeUnique = "Ya existe un empleado registrado con ese DNI";
    } else if (err.constraint === "reservas_codigo_reserva_key") {
      mensajeUnique = "Ya existe una reserva registrada con ese código";
    } else if (err.constraint === "uq_turnos_dia_horario") {
      mensajeUnique = "Ya existe un turno asignado para ese día y horario. Podés editarlo si querés.";
    }
    return res.status(409).json({ error: mensajeUnique, detalle: err.detail });
  }
  if (err.code === "23514") {
    return res.status(400).json({
      error: "Algún dato no cumple con las reglas de validación de la base de datos",
      detalle: err.constraint || err.detail,
    });
  }
  if (err.code === "23503") {
    return res.status(400).json({ error: "El registro relacionado (FK) no existe", detalle: err.detail });
  }
  if (err.code === "23502" || err.code === "22P02" || err.code === "22007" || err.code === "22001") {
    const msg = err.code === "22001"
      ? "El texto ingresado supera el máximo de caracteres permitido."
      : "Faltan datos o tienen formato inválido";
    return res.status(400).json({ error: msg, detalle: err.message });
  }
  console.error("Error de base de datos:", err);
  return res.status(500).json({ error: "Error interno al consultar la base de datos" });
}

function formatearPlato(row, req) {
  const host = req.get("host");
  let imagen = row.imagen_url || null;
  if (imagen && !/^https?:\/\//i.test(imagen)) {
    const rutaRelativa = imagen.startsWith("/") ? imagen : `/${imagen}`;
    imagen = host ? `${req.protocol}://${host}${rutaRelativa}` : rutaRelativa;
  }
  return {
    ...row,
    precio: Number(row.precio),
    imagen_url_comida: imagen,
  };
}

function registrarCrud(
  paths,
  {
    tabla,
    camposRequeridos,
    camposOpcionales = [],
    selectAllSql,
    selectOneSql,
    orderBy = "id ASC",
    mapRow,
    prepararBody,
    validar,
  }
) {
  const todosLosCampos = [...camposRequeridos, ...camposOpcionales];

  function validarFaltantes(body) {
    return camposRequeridos.filter(
      (c) => body[c] === undefined || body[c] === null || body[c] === ""
    );
  }

  paths.forEach((basePath) => {
    app.get(basePath, async (req, res) => {
      try {
        const result = selectAllSql
          ? await selectAllSql(req)
          : await pool.query(`SELECT * FROM ${tabla} ORDER BY ${orderBy}`);
        const filas = result.rows.map((r) => (mapRow ? mapRow(r, req) : r));
        return res.status(200).json(filas);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    app.get(`${basePath}/:id`, async (req, res) => {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "El ID debe ser un entero positivo" });

      try {
        const result = selectOneSql
          ? await selectOneSql(id, req)
          : await pool.query(`SELECT * FROM ${tabla} WHERE id = $1`, [id]);
        if (result.rows.length === 0) return res.status(404).json({ error: "Registro no encontrado" });
        const fila = mapRow ? mapRow(result.rows[0], req) : result.rows[0];
        return res.status(200).json(fila);
      } catch (err) {
        return responderErrorDb(res, err);
      }
    });

    app.post(basePath, async (req, res) => {
      try {
        const body = prepararBody ? prepararBody({ ...req.body }, true) : { ...req.body };

        const faltantes = validarFaltantes(body);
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

    app.put(`${basePath}/:id`, async (req, res) => {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: "El ID debe ser un entero positivo" });

      try {
        const body = prepararBody ? prepararBody({ ...req.body }, false) : { ...req.body };
        const faltantes = validarFaltantes(body);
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

const MENU_CON_RECETA_SQL = `
  SELECT
    m.*,
    r.id AS receta_id,
    r.tiempo_preparacion AS receta_tiempo_preparacion,
    r.ingredientes AS receta_ingredientes,
    r.cantidad_porciones AS receta_cantidad_porciones,
    r.pasos_elaboracion AS receta_pasos_elaboracion,
    r.autor_nombre AS receta_autor_nombre
  FROM menu m
  LEFT JOIN LATERAL (
    SELECT *
    FROM recetas
    WHERE menu_id = m.id
    ORDER BY id ASC
    LIMIT 1
  ) r ON true
`;

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    const esquema = await pool.query("SELECT to_regclass('public.menu') AS tabla");
    if (!esquema.rows[0].tabla) {
      return res.status(503).json({ status: "error", database: "schema_missing" });
    }
    return res.status(200).json({ status: "ok", database: "connected" });
  } catch (err) {
    return res.status(500).json({ status: "error", database: "disconnected" });
  }
});

app.post("/api/acceso/verificar", (req, res) => {
  const clave = String(req.body?.clave || "").trim();

  if (!clave) {
    return res.status(400).json({ acceso: "denegado", error: "Ingresá una palabra clave." });
  }

  const claveBuf = Buffer.from(clave);
  const personalBuf = Buffer.from(CLAVE_ACCESO_PERSONAL);
  const pekeBuf = Buffer.from(CLAVE_ACCESO_PEKE);

  if (claveBuf.length === personalBuf.length && crypto.timingSafeEqual(claveBuf, personalBuf)) {
    return res.status(200).json({ acceso: "personal" });
  }

  if (claveBuf.length === pekeBuf.length && crypto.timingSafeEqual(claveBuf, pekeBuf)) {
    return res.status(200).json({ acceso: "peke" });
  }

  return res.status(401).json({ acceso: "denegado", error: "Palabra clave incorrecta." });
});

registrarCrud(["/api/menu", "/api/comidas"], {
  tabla: "menu",
  camposRequeridos: [
    "nombre",
    "precio",
    "categoria",
    "descripcion",
    "tiempo_espera",
    "plato_para",
    "imagen_url",
    "disponible",
  ],
  mapRow: formatearPlato,
  selectAllSql: () => pool.query(`${MENU_CON_RECETA_SQL} ORDER BY m.id ASC`),
  selectOneSql: (id) => pool.query(`${MENU_CON_RECETA_SQL} WHERE m.id = $1`, [id]),
  prepararBody: (body) => {
    if (body.imagen_url === undefined && body.imagen_url_comida !== undefined) {
      body.imagen_url = body.imagen_url_comida;
    }
    return body;
  },
});

registrarCrud(["/api/recetas"], {
  tabla: "recetas",
  camposRequeridos: [
    "menu_id",
    "tiempo_preparacion",
    "ingredientes",
    "cantidad_porciones",
    "pasos_elaboracion",
  ],
  camposOpcionales: ["autor_nombre"],
});

registrarCrud(["/api/mesas"], {
  tabla: "mesas",
  camposRequeridos: ["numero", "capacidad", "estado", "sector", "en_servicio", "es_vip"],
  camposOpcionales: ["observaciones"],
  orderBy: "numero ASC",
});

registrarCrud(["/api/reservas"], {
  tabla: "reservas",
  camposRequeridos: [
    "mesa_id",
    "codigo_reserva",
    "nombre_cliente",
    "cantidad_personas",
    "fecha_reserva",
    "hora_reserva",
    "telefono_contacto",
  ],
  camposOpcionales: ["observaciones_comentarios"],
  prepararBody: (body, esCreacion) => {
    if (esCreacion && !body.codigo_reserva) {
      body.codigo_reserva = generarCodigoReservaAleatorio(10);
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

    const ahoraAR = new Date(
      new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" })
    );
    const hoyAR = `${ahoraAR.getFullYear()}-${String(ahoraAR.getMonth() + 1).padStart(2, "0")}-${String(ahoraAR.getDate()).padStart(2, "0")}`;

    if (body.fecha_reserva !== undefined) {
      const fechaStr = String(body.fecha_reserva).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaStr) || fechaStr < hoyAR || fechaStr > "2027-12-31") {
        return {
          status: 400,
          mensaje: "La fecha de la reserva debe estar entre hoy y el 31/12/2027 (hora Argentina)",
        };
      }
    }

    if (body.hora_reserva !== undefined) {
      const matchHora = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(String(body.hora_reserva).trim());
      if (!matchHora) {
        return { status: 400, mensaje: "El formato de hora_reserva debe ser HH:MM" };
      }
      const minutos = Number(matchHora[1]) * 60 + Number(matchHora[2]);
      const esMediodia = minutos >= 11 * 60 && minutos <= 15 * 60 + 30;
      const esNoche = minutos >= 18 * 60 + 30 || minutos <= 30;
      if (!esMediodia && !esNoche) {
        return {
          status: 400,
          mensaje: "El horario de reserva debe estar entre 11:00–15:30 hs o 18:30–00:30 hs (hora Argentina)",
        };
      }

      const fechaCheck = body.fecha_reserva ? String(body.fecha_reserva).slice(0, 10) : null;
      if (fechaCheck === hoyAR) {
        const minutosAhora = ahoraAR.getHours() * 60 + ahoraAR.getMinutes();
        const minutosTurno = minutos <= 30 ? minutos + 24 * 60 : minutos;
        const minutosActuales = minutosAhora <= 30 ? minutosAhora + 24 * 60 : minutosAhora;
        if (minutosTurno < minutosActuales) {
          return {
            status: 400,
            mensaje: "Ese horario de hoy ya pasó en hora Argentina",
          };
        }
      }
    }

    return null;
  },
  selectAllSql: (req) => {
    const { codigo } = req.query;
    const where = codigo ? "WHERE LOWER(r.codigo_reserva) = LOWER($1)" : "";
    const params = codigo ? [codigo] : [];
    return pool.query(
      `SELECT r.*, m.numero AS mesa_numero, m.sector AS mesa_sector, m.es_vip AS mesa_es_vip
       FROM reservas r
       JOIN mesas m ON m.id = r.mesa_id
       ${where}
       ORDER BY r.fecha_reserva ASC, r.hora_reserva ASC`,
      params
    );
  },
});

registrarCrud(["/api/empleados"], {
  tabla: "empleados",
  camposRequeridos: [
    "nombre",
    "dni",
    "telefono",
    "rol",
    "sueldo_mensual",
    "anio_ingreso",
    "cantidad_faltas",
  ],
});

registrarCrud(["/api/turnos"], {
  tabla: "turnos",
  camposRequeridos: ["dia", "horario_inicio", "horario_final", "activo", "cantidad_empleados"],
  camposOpcionales: ["observaciones"],
  validar: async (body, esParcial, idTurno) => {
    let dia = body.dia;
    let inicio = body.horario_inicio;
    let finalHora = body.horario_final;

    if (esParcial && (dia === undefined || inicio === undefined || finalHora === undefined)) {
      const actual = await pool.query(
        "SELECT dia, horario_inicio, horario_final FROM turnos WHERE id = $1",
        [idTurno]
      );
      if (actual.rows.length === 0) return { status: 404, mensaje: "Turno no encontrado" };
      if (dia === undefined) dia = actual.rows[0].dia;
      if (inicio === undefined) inicio = actual.rows[0].horario_inicio;
      if (finalHora === undefined) finalHora = actual.rows[0].horario_final;
    }

    const diaNorm = normalizarDiaTurno(dia);
    const inicioNorm = normalizarHoraTurno(inicio);
    const finalNorm = normalizarHoraTurno(finalHora);

    if (!diaNorm || !inicioNorm || !finalNorm) return null;

    const params = [diaNorm, inicioNorm, finalNorm];
    let sql = `
      SELECT id
      FROM turnos
      WHERE regexp_replace(translate(lower(trim(dia)), 'áéíóú', 'aeiou'), '\\s+', '', 'g') = $1
        AND to_char(horario_inicio, 'HH24:MI') = $2
        AND to_char(horario_final, 'HH24:MI') = $3
    `;

    if (idTurno) {
      params.push(Number(idTurno));
      sql += " AND id <> $4";
    }

    sql += " LIMIT 1";
    const dup = await pool.query(sql, params);

    if (dup.rows.length > 0) {
      return {
        status: 409,
        mensaje: `Ya existe un turno asignado para ${dia} (${inicioNorm} a ${finalNorm}). Podés editarlo si querés.`,
      };
    }

    return null;
  },
});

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
      if (body.recomendada !== undefined) {
        const esperada = calif >= 6;
        if (Boolean(body.recomendada) !== esperada) {
          return {
            status: 400,
            mensaje: esperada
              ? "Si la calificación es 6 o más, 'recomendada' debe ser true"
              : "Si la calificación es 5 o menos, 'recomendada' debe ser false",
          };
        }
      }
    }
    return null;
  },
  selectAllSql: (req) => {
    const { menu_id } = req.query;
    const where = menu_id ? "WHERE r.menu_id = $1" : "";
    const params = menu_id ? [Number(menu_id)] : [];
    return pool.query(
      `SELECT r.*, m.nombre AS plato_nombre
       FROM resenias r
       JOIN menu m ON m.id = r.menu_id
       ${where}
       ORDER BY r.fecha DESC, r.id DESC`,
      params
    );
  },
});

registrarCrud(["/api/empleados-turnos"], {
  tabla: "empleados_turnos",
  camposRequeridos: ["empleado_id", "turno_id", "asistencia_empleado", "horas_extras", "feriados"],
});

app.get("/api/asignaciones-turnos", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         et.id,
         et.empleado_id,
         e.nombre AS empleado_nombre,
         e.rol AS empleado_rol,
         et.turno_id,
         t.dia AS turno_dia,
         t.horario_inicio,
         t.horario_final,
         t.cantidad_empleados,
         et.asistencia_empleado,
         et.horas_extras,
         et.feriados
       FROM empleados_turnos et
       JOIN empleados e ON e.id = et.empleado_id
       JOIN turnos t ON t.id = et.turno_id
       ORDER BY t.id ASC, e.nombre ASC`
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return responderErrorDb(res, err);
  }
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
});

async function iniciarServidor() {
  await inicializarEsquema();
  app.listen(port, "0.0.0.0", () => {
    console.log(`Servidor corriendo en http://localhost:${port}`);
  });
}

iniciarServidor().catch((err) => {
  console.error("No se pudo iniciar el backend:", err);
  process.exit(1);
});