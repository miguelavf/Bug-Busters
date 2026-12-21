// Clave esperada y referencias a los elementos del formulario y panel de personal
const PALABRA_CLAVE = "CICLON1908";
const API_BASE_URL =
    window.location.port === "8080" || window.location.port === ""
        ? "/api"
        : "http://localhost:3000/api";
const inputClave = document.getElementById("clave-acceso");
const btnValidar = document.getElementById("btn-validar-clave");
const mensajeClave = document.getElementById("mensaje-clave");
const btnIrPanel = document.getElementById("btn-ir-panel");
const seccionTablas = document.getElementById("seccion-tablas-personal");
const btnOcultarPanel = document.getElementById("btn-ocultar-panel");

// Turnos oficiales según el footer del restaurante
const TURNOS_VALIDOS = new Set(["11:00|16:00", "18:30|01:00"]);

// Mapa canónico de días de la semana para el <select>
const DIAS_SEMANA_CANONICOS = new Map([
    ["lunes", "Lunes"],
    ["martes", "Martes"],
    ["miercoles", "Miércoles"],
    ["miércoles", "Miércoles"],
    ["jueves", "Jueves"],
    ["viernes", "Viernes"],
    ["sabado", "Sábado"],
    ["sábado", "Sábado"],
    ["domingo", "Domingo"],
]);

// Bandera en memoria: solo pasa a true al acertar la clave en la sesión actual
let claveValidada = false;

// Cachés e IDs en edición (null = modo alta / POST, número = modo actualización / PUT)
let empleadosCache = [];
let turnosCache = [];
let idEmpleadoEnEdicion = null;
let idTurnoEnEdicion = null;

// Restablece el formulario y oculta tanto el botón de acceso al panel como las tablas
function resetearEstadoAcceso() {
    claveValidada = false;
    cancelarEdicionEmpleado();
    cancelarEdicionTurno();
    if (inputClave) {
        inputClave.value = "";
    }
    if (mensajeClave) {
        mensajeClave.textContent = "";
        mensajeClave.className = "mensaje-clave";
    }
    if (btnIrPanel) {
        btnIrPanel.style.display = "none";
    }
    if (seccionTablas) {
        seccionTablas.style.display = "none";
    }
}

// Compara el valor ingresado (sin espacios en los extremos) contra PALABRA_CLAVE;
// si falla, revoca la validación y oculta el panel y el botón
function verificarPalabraClave() {
    const valorIngresado = inputClave.value.trim();

    if (valorIngresado === PALABRA_CLAVE) {
        claveValidada = true;
        mensajeClave.textContent = "Palabra clave correcta. Ya podés ver las tablas.";
        mensajeClave.className = "mensaje-clave ok";
        btnIrPanel.style.display = "inline-block";
    } else {
        claveValidada = false;
        seccionTablas.style.display = "none";
        mensajeClave.textContent = "Palabra clave incorrecta.";
        mensajeClave.className = "mensaje-clave error";
        btnIrPanel.style.display = "none";
    }
}

function normalizarHora(valor) {
    return String(valor || "").slice(0, 5);
}

function normalizarDia(valor) {
    const clave = String(valor || "").trim().toLowerCase();
    return DIAS_SEMANA_CANONICOS.get(clave) || "";
}

// Arma la lista de empleados para cada turno respetando cantidad_empleados.
// Primero toma los registros reales de empleados_turnos; si hay menos que el cupo
// indicado en turno.cantidad_empleados, completa los faltantes rotando el resto de empleados.
function calcularEmpleadosPorTurno(empleados, turnos, asignacionesDb = []) {
    const empleadosPorId = new Map();
    empleados.forEach((emp) => {
        empleadosPorId.set(Number(emp.id), emp);
    });

    const realesPorTurno = new Map();
    asignacionesDb.forEach((rel) => {
        const empId = Number(rel.empleado_id);
        const turnoId = Number(rel.turno_id);
        const emp = empleadosPorId.get(empId);

        if (emp) {
            if (!realesPorTurno.has(turnoId)) {
                realesPorTurno.set(turnoId, []);
            }
            const lista = realesPorTurno.get(turnoId);
            if (!lista.some((x) => Number(x.id) === empId)) {
                lista.push(emp);
            }
        }
    });

    const empleadosPorTurno = new Map();
    let cursor = 0;

    turnos.forEach((turno) => {
        const turnoId = Number(turno.id);
        const cupo = Math.max(0, Number(turno.cantidad_empleados) || 0);
        const reales = realesPorTurno.get(turnoId) || [];

        const elegidosIds = new Set(reales.map((e) => Number(e.id)));
        const nombres = reales.map((e) => e.nombre);

        const objetivo = Math.min(cupo, empleados.length);
        let intentos = 0;
        while (nombres.length < objetivo && intentos < empleados.length) {
            const candidato = empleados[(cursor + intentos) % empleados.length];
            const candidatoId = Number(candidato.id);
            if (!elegidosIds.has(candidatoId)) {
                elegidosIds.add(candidatoId);
                nombres.push(candidato.nombre);
            }
            intentos += 1;
        }
        if (empleados.length > 0 && objetivo > 0) {
            cursor = (cursor + objetivo) % empleados.length;
        }

        empleadosPorTurno.set(turnoId, {
            nombres,
            cupo,
            faltan: Math.max(0, cupo - nombres.length),
        });
    });

    return empleadosPorTurno;
}

// Renderiza la tabla de empleados con botones Editar y Eliminar
function renderizarTablaEmpleados(empleados) {
    const tbody = document.getElementById("tbody-empleados");
    if (!empleados.length) {
        tbody.innerHTML = '<tr><td colspan="9">No hay empleados registrados.</td></tr>';
        return;
    }

    tbody.replaceChildren();
    empleados.forEach((emp) => {
        const fila = document.createElement("tr");
        const valores = [
            emp.id,
            emp.nombre,
            emp.dni,
            emp.telefono,
            emp.rol,
            `$${Number(emp.sueldo_mensual).toLocaleString("es-AR", { minimumFractionDigits: 2 })}`,
            emp.anio_ingreso,
            emp.cantidad_faltas,
        ];

        valores.forEach((valor) => {
            const celda = document.createElement("td");
            celda.textContent = valor ?? "-";
            fila.appendChild(celda);
        });

        const celdaAcciones = document.createElement("td");
        const acciones = document.createElement("div");
        acciones.className = "fila-acciones";

        const btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "btn-azul";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", () => iniciarEdicionEmpleado(emp.id));

        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.addEventListener("click", () => eliminarEmpleadoPorId(emp.id));

        acciones.append(btnEditar, btnEliminar);
        celdaAcciones.appendChild(acciones);
        fila.appendChild(celdaAcciones);
        tbody.appendChild(fila);
    });
}

// Renderiza la tabla de turnos mostrando los nombres correspondientes al cupo y botones Editar/Eliminar
function renderizarTablaTurnos(turnos, empleadosPorTurno) {
    const tbody = document.getElementById("tbody-turnos");
    if (!turnos.length) {
        tbody.innerHTML = '<tr><td colspan="9">No hay turnos registrados.</td></tr>';
        return;
    }

    tbody.replaceChildren();
    turnos.forEach((turno) => {
        const fila = document.createElement("tr");
        const estado = document.createElement("span");
        estado.className = turno.activo ? "badge-activo" : "badge-inactivo";
        estado.textContent = turno.activo ? "Activo" : "Expirado";

        const info = empleadosPorTurno.get(Number(turno.id));
        let textoAsignados = "Sin asignar";
        if (info && info.nombres.length > 0) {
            const lista = info.nombres.join(", ");
            textoAsignados =
                info.faltan > 0
                    ? `${lista} (faltan ${info.faltan} para cupo ${info.cupo})`
                    : lista;
        }

        const valores = [
            turno.id,
            turno.dia,
            normalizarHora(turno.horario_inicio),
            normalizarHora(turno.horario_final),
            estado,
            turno.cantidad_empleados,
            textoAsignados,
            turno.observaciones || "-",
        ];

        valores.forEach((valor) => {
            const celda = document.createElement("td");
            if (valor instanceof Node) {
                celda.appendChild(valor);
            } else {
                celda.textContent = valor ?? "-";
            }
            fila.appendChild(celda);
        });

        const celdaAcciones = document.createElement("td");
        const acciones = document.createElement("div");
        acciones.className = "fila-acciones";

        const btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "btn-azul";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", () => iniciarEdicionTurno(turno.id));

        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.addEventListener("click", () => eliminarTurnoPorId(turno.id));

        acciones.append(btnEditar, btnEliminar);
        celdaAcciones.appendChild(acciones);
        fila.appendChild(celdaAcciones);
        tbody.appendChild(fila);
    });
}

async function cargarPersonalYTurnos() {
    const tbodyEmp = document.getElementById("tbody-empleados");
    const tbodyTur = document.getElementById("tbody-turnos");
    tbodyEmp.innerHTML = '<tr><td colspan="9">Cargando empleados...</td></tr>';
    tbodyTur.innerHTML = '<tr><td colspan="9">Cargando turnos...</td></tr>';

    try {
        const [resEmp, resTur, resRel] = await Promise.all([
            fetch(`${API_BASE_URL}/empleados`),
            fetch(`${API_BASE_URL}/turnos`),
            fetch(`${API_BASE_URL}/empleados-turnos`),
        ]);
        if (!resEmp.ok) throw new Error(`Empleados HTTP ${resEmp.status}`);
        if (!resTur.ok) throw new Error(`Turnos HTTP ${resTur.status}`);

        empleadosCache = await resEmp.json();
        turnosCache = await resTur.json();
        const asignaciones = resRel.ok ? await resRel.json() : [];

        const empleadosPorTurno = calcularEmpleadosPorTurno(empleadosCache, turnosCache, asignaciones);
        renderizarTablaEmpleados(empleadosCache);
        renderizarTablaTurnos(turnosCache, empleadosPorTurno);
    } catch (err) {
        console.error("Error al cargar empleados/turnos:", err);
        tbodyEmp.innerHTML = '<tr><td colspan="9">No se pudieron cargar los empleados.</td></tr>';
        tbodyTur.innerHTML = '<tr><td colspan="9">No se pudieron cargar los turnos.</td></tr>';
    }
}

async function cargarEmpleados() {
    await cargarPersonalYTurnos();
}

async function cargarTurnos() {
    await cargarPersonalYTurnos();
}

btnValidar.addEventListener("click", verificarPalabraClave);

inputClave.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        verificarPalabraClave();
    }
});

btnIrPanel.addEventListener("click", () => {
    if (!claveValidada || inputClave.value.trim() !== PALABRA_CLAVE) {
        verificarPalabraClave();
        return;
    }

    seccionTablas.style.display = "block";
    cargarPersonalYTurnos();
    seccionTablas.scrollIntoView({ behavior: "smooth" });
});

btnOcultarPanel.addEventListener("click", () => {
    resetearEstadoAcceso();
});

window.addEventListener("DOMContentLoaded", resetearEstadoAcceso);
window.addEventListener("pageshow", resetearEstadoAcceso);

// --- EMPLEADOS (ALTA + EDICIÓN PUT + BAJA) ---
const formEmpleado = document.getElementById("form-empleado");
const errorEmpleado = document.getElementById("error-empleado");
const tituloFormEmpleado = document.getElementById("titulo-form-empleado");
const btnSubmitEmpleado = document.getElementById("btn-submit-empleado");
const btnCancelarEmpleado = document.getElementById("btn-cancelar-empleado");

function cancelarEdicionEmpleado() {
    idEmpleadoEnEdicion = null;
    formEmpleado.reset();
    Array.from(formEmpleado.elements).forEach((el) => {
        el.classList?.remove("input-ok", "input-error");
    });
    errorEmpleado.replaceChildren();
    if (tituloFormEmpleado) tituloFormEmpleado.textContent = "Agregar Empleado";
    if (btnSubmitEmpleado) btnSubmitEmpleado.textContent = "Agregar Empleado";
    if (btnCancelarEmpleado) btnCancelarEmpleado.style.display = "none";
}

function iniciarEdicionEmpleado(id) {
    const emp = empleadosCache.find((item) => Number(item.id) === Number(id));
    if (!emp) return;

    idEmpleadoEnEdicion = Number(emp.id);
    formEmpleado.elements["nombre"].value = emp.nombre || "";
    formEmpleado.elements["dni"].value = emp.dni ?? "";
    formEmpleado.elements["telefono"].value = emp.telefono ?? "";
    formEmpleado.elements["rol"].value = emp.rol || "";
    formEmpleado.elements["sueldo_mensual"].value = emp.sueldo_mensual ?? "";
    formEmpleado.elements["anio_ingreso"].value = emp.anio_ingreso ?? "";
    formEmpleado.elements["faltas"].value = emp.cantidad_faltas ?? 0;

    Array.from(formEmpleado.elements).forEach((el) => {
        el.classList?.remove("input-ok", "input-error");
    });
    errorEmpleado.replaceChildren();
    if (tituloFormEmpleado) tituloFormEmpleado.textContent = `Editar Empleado #${emp.id}`;
    if (btnSubmitEmpleado) btnSubmitEmpleado.textContent = "Guardar cambios";
    if (btnCancelarEmpleado) btnCancelarEmpleado.style.display = "inline-block";

    formEmpleado.scrollIntoView({ behavior: "smooth", block: "center" });
}

btnCancelarEmpleado?.addEventListener("click", cancelarEdicionEmpleado);

function validarEmpleado(form) {
    const nombre = form.elements["nombre"].value.trim();
    const dniStr = form.elements["dni"].value.trim();
    const telStr = form.elements["telefono"].value.trim();
    const rol = form.elements["rol"].value.trim().toLowerCase();
    const sueldoStr = form.elements["sueldo_mensual"].value.trim();
    const sueldo = Number(sueldoStr);
    const anioStr = form.elements["anio_ingreso"].value.trim();
    const anio = Number(anioStr);
    const faltasStr = form.elements["faltas"].value.trim();
    const faltas = Number(faltasStr);

    const resultados = [
        {
            input: form.elements["nombre"],
            campo: "Nombre",
            ok: nombre.length >= 3 && /^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$/.test(nombre),
            error: "Debe tener al menos 3 letras y contener solo letras y un único espacio entre palabras."
        },
        {
            input: form.elements["dni"],
            campo: "DNI",
            ok: /^\d+$/.test(dniStr) && Number(dniStr) >= 1000000 && Number(dniStr) <= 99999999,
            error: "Debe ser un número de entre 7 y 8 dígitos (sin puntos ni letras)."
        },
        {
            input: form.elements["telefono"],
            campo: "Teléfono",
            ok: /^\d+$/.test(telStr) && telStr.length >= 8 && telStr.length <= 15,
            error: "Debe contener solo números (entre 8 y 15 dígitos, sin letras)."
        },
        {
            input: form.elements["rol"],
            campo: "Rol",
            ok: ["mozo", "parrillero", "cajero", "encargado"].includes(rol),
            error: "Debe ser: Mozo, Parrillero, Cajero o Encargado."
        },
        {
            input: form.elements["sueldo_mensual"],
            campo: "Sueldo Mensual",
            ok: /^\d+(\.\d{1,2})?$/.test(sueldoStr) && sueldo >= 500000 && sueldo <= 5000000,
            error: "Escribí un número entre 500000 y 5000000 (sin flechas)."
        },
        {
            input: form.elements["anio_ingreso"],
            campo: "Año de Ingreso",
            ok: /^\d{4}$/.test(anioStr) && Number.isInteger(anio) && anio >= 2020 && anio <= 2026,
            error: "Escribí un año entre 2020 y 2026."
        },
        {
            input: form.elements["faltas"],
            campo: "Faltas",
            ok: /^\d+$/.test(faltasStr) && Number.isInteger(faltas) && faltas >= 0 && faltas <= 100,
            error: "Escribí un número entero entre 0 y 100."
        }
    ];

    resultados.forEach((r) => {
        r.input.classList.remove("input-ok", "input-error");
        r.input.classList.add(r.ok ? "input-ok" : "input-error");
    });

    return resultados;
}

function mostrarResultadosValidacion(contenedor, resultados) {
    const ul = document.createElement("ul");
    ul.className = "lista-validacion";

    resultados.forEach((r) => {
        const li = document.createElement("li");
        if (r.ok) {
            li.className = "item-ok";
            li.textContent = `✔ ${r.campo}: Correcto`;
        } else {
            li.className = "item-error";
            li.textContent = `✖ ${r.campo}: ${r.error}`;
        }
        ul.appendChild(li);
    });

    contenedor.replaceChildren(ul);
}

formEmpleado.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEmpleado.replaceChildren();

    const formData = new FormData(formEmpleado);

    const empleado = {
        nombre: formData.get("nombre").trim(),
        dni: formData.get("dni").trim(),
        telefono: formData.get("telefono").trim(),
        rol: formData.get("rol").trim(),
        sueldo_mensual: Number(formData.get("sueldo_mensual").trim()),
        anio_ingreso: Number(formData.get("anio_ingreso").trim()),
        cantidad_faltas: Number(formData.get("faltas").trim())
    };

    const resultados = validarEmpleado(formEmpleado);
    if (resultados.some((r) => !r.ok)) {
        mostrarResultadosValidacion(errorEmpleado, resultados);
        return;
    }

    empleado.dni = Number(empleado.dni);
    empleado.telefono = Number(empleado.telefono);

    const esEdicion = idEmpleadoEnEdicion !== null;
    const url = esEdicion
        ? `${API_BASE_URL}/empleados/${idEmpleadoEnEdicion}`
        : `${API_BASE_URL}/empleados`;
    const metodo = esEdicion ? "PUT" : "POST";

    try {
        const res = await fetch(url, {
            method: metodo,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(empleado)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            errorEmpleado.textContent = data.error || `Error HTTP ${res.status}`;
            return;
        }

        cancelarEdicionEmpleado();
        await cargarPersonalYTurnos();
    } catch (err) {
        console.error("Error al guardar empleado:", err);
        errorEmpleado.textContent = "No se pudo conectar con el servidor.";
    }
});

// --- TURNOS (ALTA + EDICIÓN PUT + BAJA, CON DÍA Y TURNO SELECCIONABLES) ---
const formTurno = document.getElementById("form-turno");
const errorTurno = document.getElementById("error-turno");
const tituloFormTurno = document.getElementById("titulo-form-turno");
const btnSubmitTurno = document.getElementById("btn-submit-turno");
const btnCancelarTurno = document.getElementById("btn-cancelar-turno");

function cancelarEdicionTurno() {
    idTurnoEnEdicion = null;
    formTurno.reset();
    Array.from(formTurno.elements).forEach((el) => {
        el.classList?.remove("input-ok", "input-error");
    });
    errorTurno.replaceChildren();
    if (tituloFormTurno) tituloFormTurno.textContent = "Agregar Turno";
    if (btnSubmitTurno) btnSubmitTurno.textContent = "Agregar Turno";
    if (btnCancelarTurno) btnCancelarTurno.style.display = "none";
}

function iniciarEdicionTurno(id) {
    const turno = turnosCache.find((item) => Number(item.id) === Number(id));
    if (!turno) return;

    idTurnoEnEdicion = Number(turno.id);
    formTurno.elements["dia"].value = normalizarDia(turno.dia);

    const horario = `${normalizarHora(turno.horario_inicio)}|${normalizarHora(turno.horario_final)}`;
    formTurno.elements["turno"].value = TURNOS_VALIDOS.has(horario)
        ? horario
        : "11:00|16:00";

    formTurno.elements["estado"].value = turno.activo ? "true" : "false";
    formTurno.elements["cant_empleados"].value = turno.cantidad_empleados ?? 1;
    formTurno.elements["observaciones"].value = turno.observaciones || "";

    Array.from(formTurno.elements).forEach((el) => {
        el.classList?.remove("input-ok", "input-error");
    });
    errorTurno.replaceChildren();
    if (tituloFormTurno) tituloFormTurno.textContent = `Editar Turno #${turno.id}`;
    if (btnSubmitTurno) btnSubmitTurno.textContent = "Guardar cambios";
    if (btnCancelarTurno) btnCancelarTurno.style.display = "inline-block";

    formTurno.scrollIntoView({ behavior: "smooth", block: "center" });
}

btnCancelarTurno?.addEventListener("click", cancelarEdicionTurno);

function validarTurno(form) {
    const dia = normalizarDia(form.elements["dia"].value);
    const horario = form.elements["turno"].value;
    const cant = Number(form.elements["cant_empleados"].value);
    const obs = form.elements["observaciones"].value.trim();

    const resultados = [
        {
            input: form.elements["dia"],
            campo: "Día",
            ok: dia !== "",
            error: "Elegí un día de la semana (Lunes a Domingo)."
        },
        {
            input: form.elements["turno"],
            campo: "Turno",
            ok: TURNOS_VALIDOS.has(horario),
            error: "Elegí entre 1° Turno (11:00 a 16:00 hs) o 2° Turno (18:30 a 01:00 hs)."
        },
        {
            input: form.elements["cant_empleados"],
            campo: "Cantidad de Empleados",
            ok: Number.isInteger(cant) && cant >= 1 && cant <= 30,
            error: "Debe ser un número entre 1 y 30."
        },
        {
            input: form.elements["observaciones"],
            campo: "Observaciones",
            ok: obs === "" || obs.length >= 3,
            error: "Debe tener al menos 3 caracteres (o dejarse vacía)."
        }
    ];

    resultados.forEach((r) => {
        r.input.classList.remove("input-ok", "input-error");
        r.input.classList.add(r.ok ? "input-ok" : "input-error");
    });

    return resultados;
}

formTurno.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorTurno.replaceChildren();

    const formData = new FormData(formTurno);
    const diaNormalizado = normalizarDia(formData.get("dia"));
    const turnoRaw = String(formData.get("turno") || "11:00|16:00");
    const [horarioInicio, horarioFinal] = turnoRaw.split("|");

    const turno = {
        dia: diaNormalizado,
        horario_inicio: horarioInicio,
        horario_final: horarioFinal,
        activo: formData.get("estado") === "true",
        cantidad_empleados: Number(formData.get("cant_empleados")),
        observaciones: formData.get("observaciones").trim() || null
    };

    const resultados = validarTurno(formTurno);
    if (resultados.some((r) => !r.ok)) {
        mostrarResultadosValidacion(errorTurno, resultados);
        return;
    }

    const esEdicion = idTurnoEnEdicion !== null;
    const url = esEdicion
        ? `${API_BASE_URL}/turnos/${idTurnoEnEdicion}`
        : `${API_BASE_URL}/turnos`;
    const metodo = esEdicion ? "PUT" : "POST";

    try {
        const res = await fetch(url, {
            method: metodo,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(turno)
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            errorTurno.textContent = data.error || `Error HTTP ${res.status}`;
            return;
        }

        cancelarEdicionTurno();
        await cargarPersonalYTurnos();
    } catch (err) {
        console.error("Error al guardar turno:", err);
        errorTurno.textContent = "No se pudo conectar con el servidor.";
    }
});

// Limpia el borde verde/rojo de un campo apenas el usuario lo edita o lo vacía
function limpiarEstadoAlEditar(form, contenedorErrores) {
    const limpiar = (e) => {
        const campo = e.target;
        if (!campo.name) return;
        campo.classList.remove("input-ok", "input-error");

        if (!form.querySelector(".input-ok, .input-error")) {
            contenedorErrores.replaceChildren();
        }
    };

    form.addEventListener("input", limpiar);
    form.addEventListener("change", limpiar);
}

limpiarEstadoAlEditar(formEmpleado, errorEmpleado);
limpiarEstadoAlEditar(formTurno, errorTurno);

async function eliminarEmpleadoPorId(idEmpleado) {
    await fetch(`${API_BASE_URL}/empleados/${idEmpleado}`, { method: "DELETE" });
    if (idEmpleadoEnEdicion !== null && Number(idEmpleadoEnEdicion) === Number(idEmpleado)) {
        cancelarEdicionEmpleado();
    }
    await cargarPersonalYTurnos();
}

async function eliminarTurnoPorId(idTurno) {
    await fetch(`${API_BASE_URL}/turnos/${idTurno}`, { method: "DELETE" });
    if (idTurnoEnEdicion !== null && Number(idTurnoEnEdicion) === Number(idTurno)) {
        cancelarEdicionTurno();
    }
    await cargarPersonalYTurnos();
}