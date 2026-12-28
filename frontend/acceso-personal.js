// Referencias a los elementos del formulario y panel de personal (la clave se valida en el backend)
const API_BASE_URL =
    window.location.port === "8080" || window.location.port === ""
        ? "/api"
        : "http://localhost:3000/api";
const inputClave = document.getElementById("clave-acceso");
const btnValidar = document.getElementById("btn-validar-clave");
const mensajeClave = document.getElementById("mensaje-clave");
const btnIrPanel = document.getElementById("btn-ir-panel");
const seccionTablas = document.getElementById("seccion-tablas-personal");
const seccionPeke = document.getElementById("seccion-peke");
const btnIrPeke = document.getElementById("btn-ir-peke");
const btnOcultarPeke = document.getElementById("btn-ocultar-peke");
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

// Tipo de acceso confirmado por el backend en la sesión actual ("personal" | "peke" | null)
let accesoConfirmado = null;

// Cachés e IDs en edición (null = modo alta / POST, número = modo actualización / PUT)
let empleadosCache = [];
let turnosCache = [];
let asignacionesCache = [];
let idEmpleadoEnEdicion = null;
let idTurnoEnEdicion = null;

function mostrarPanelPeke() {
    if (!seccionPeke) return;
    seccionPeke.classList.remove("visible");
    seccionPeke.hidden = false;
    void seccionPeke.offsetWidth;
    seccionPeke.classList.add("visible");
    seccionPeke.scrollIntoView({ behavior: "smooth", block: "center" });
}

function ocultarPanelPeke() {
    if (!seccionPeke) return;
    seccionPeke.classList.remove("visible");
    seccionPeke.hidden = true;
}

// Restablece el formulario y oculta tanto los botones de acceso como ambos paneles
function resetearEstadoAcceso() {
    accesoConfirmado = null;
    ocultarPanelPeke();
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
    if (btnIrPeke) {
        btnIrPeke.style.display = "none";
    }
    if (seccionTablas) {
        seccionTablas.style.display = "none";
    }
}

// Valida la palabra clave contra el backend para no exponerla en el navegador
async function verificarPalabraClave() {
    const valorIngresado = inputClave.value.trim();
    accesoConfirmado = null;
    btnIrPanel.style.display = "none";
    if (btnIrPeke) btnIrPeke.style.display = "none";

    if (!valorIngresado) {
        ocultarPanelPeke();
        seccionTablas.style.display = "none";
        mensajeClave.textContent = "Ingresá una palabra clave.";
        mensajeClave.className = "mensaje-clave error";
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/acceso/verificar`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clave: valorIngresado }),
        });

        const data = await res.json().catch(() => ({}));

        if (res.ok && data.acceso === "personal") {
            ocultarPanelPeke();
            accesoConfirmado = "personal";
            mensajeClave.textContent = "Palabra clave correcta. Ya podés ver las tablas.";
            mensajeClave.className = "mensaje-clave ok";
            btnIrPanel.style.display = "inline-block";
        } else if (res.ok && data.acceso === "peke") {
            seccionTablas.style.display = "none";
            accesoConfirmado = "peke";
            mensajeClave.textContent = "Palabra clave correcta. Ya podés ver el mensaje especial.";
            mensajeClave.className = "mensaje-clave ok";
            if (btnIrPeke) btnIrPeke.style.display = "inline-block";
        } else {
            ocultarPanelPeke();
            seccionTablas.style.display = "none";
            mensajeClave.textContent = data.error || "Palabra clave incorrecta.";
            mensajeClave.className = "mensaje-clave error";
        }
    } catch (err) {
        console.error("Error al verificar palabra clave:", err);
        ocultarPanelPeke();
        seccionTablas.style.display = "none";
        mensajeClave.textContent = "No se pudo verificar la palabra clave con el servidor.";
        mensajeClave.className = "mensaje-clave error";
    }
}

function normalizarHora(valor) {
    return String(valor || "").trim().slice(0, 5);
}

function normalizarDia(valor) {
    const clave = String(valor || "").trim().toLowerCase();
    return DIAS_SEMANA_CANONICOS.get(clave) || "";
}

function normalizarClaveDia(valor) {
    return String(valor || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "");
}

// Arma la lista de empleados para cada turno usando solo los registros reales de empleados_turnos.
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
    turnos.forEach((turno) => {
        const turnoId = Number(turno.id);
        const reales = realesPorTurno.get(turnoId) || [];
        empleadosPorTurno.set(turnoId, {
            nombres: reales.map((e) => e.nombre),
            ids: reales.map((e) => Number(e.id)),
        });
    });

    return empleadosPorTurno;
}

function renderizarSelectorEmpleadosTurno(empleados, idsSeleccionados = []) {
    const contenedor = document.getElementById("selector-empleados-turno");
    if (!contenedor) return;

    const seleccionadosSet = new Set(idsSeleccionados.map(Number));
    contenedor.replaceChildren();

    if (!empleados.length) {
        contenedor.textContent = "No hay empleados cargados.";
        return;
    }

    empleados.forEach((emp) => {
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "empleados_ids";
        checkbox.value = emp.id;
        checkbox.checked = seleccionadosSet.has(Number(emp.id));

        label.append(checkbox, ` ${emp.nombre} (${emp.rol})`);
        contenedor.appendChild(label);
    });
}

// Renderiza la tabla de empleados sin columna ID, conservando botones Editar y Eliminar
function renderizarTablaEmpleados(empleados) {
    const tbody = document.getElementById("tbody-empleados");
    if (!empleados.length) {
        tbody.innerHTML = '<tr><td colspan="8">No hay empleados registrados.</td></tr>';
        return;
    }

    tbody.replaceChildren();
    empleados.forEach((emp) => {
        const fila = document.createElement("tr");
        const valores = [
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

// Renderiza la tabla de turnos sin columna ID, mostrando los nombres asignados y botones Editar/Eliminar
function renderizarTablaTurnos(turnos, empleadosPorTurno) {
    const tbody = document.getElementById("tbody-turnos");
    if (!turnos.length) {
        tbody.innerHTML = '<tr><td colspan="8">No hay turnos registrados.</td></tr>';
        return;
    }

    tbody.replaceChildren();
    turnos.forEach((turno) => {
        const fila = document.createElement("tr");
        const estado = document.createElement("span");
        estado.className = turno.activo ? "badge-activo" : "badge-inactivo";
        estado.textContent = turno.activo ? "Presente" : "Ausente";

        const info = empleadosPorTurno.get(Number(turno.id));
        const textoAsignados =
            info && info.nombres.length > 0 ? info.nombres.join(", ") : "Sin asignar";

        const valores = [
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

        acciones.appendChild(btnEditar);

        if (info && info.ids.length > 0) {
            const btnDesasignar = document.createElement("button");
            btnDesasignar.type = "button";
            btnDesasignar.className = "btn-outline";
            btnDesasignar.textContent = "Desasignar";
            btnDesasignar.addEventListener("click", () => desasignarEmpleadosDeTurno(turno.id));
            acciones.appendChild(btnDesasignar);
        }

        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.addEventListener("click", () => eliminarTurnoPorId(turno.id));

        acciones.appendChild(btnEliminar);
        celdaAcciones.appendChild(acciones);
        fila.appendChild(celdaAcciones);
        tbody.appendChild(fila);
    });
}

async function cargarPersonalYTurnos() {
    const tbodyEmp = document.getElementById("tbody-empleados");
    const tbodyTur = document.getElementById("tbody-turnos");
    tbodyEmp.innerHTML = '<tr><td colspan="8">Cargando empleados...</td></tr>';
    tbodyTur.innerHTML = '<tr><td colspan="8">Cargando turnos...</td></tr>';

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
        asignacionesCache = resRel.ok ? await resRel.json() : [];

        const empleadosPorTurno = calcularEmpleadosPorTurno(empleadosCache, turnosCache, asignacionesCache);
        renderizarTablaEmpleados(empleadosCache);
        renderizarTablaTurnos(turnosCache, empleadosPorTurno);
        renderizarSelectorEmpleadosTurno(empleadosCache);
    } catch (err) {
        console.error("Error al cargar empleados/turnos:", err);
        tbodyEmp.innerHTML = '<tr><td colspan="8">No se pudieron cargar los empleados.</td></tr>';
        tbodyTur.innerHTML = '<tr><td colspan="8">No se pudieron cargar los turnos.</td></tr>';
    }
}

btnValidar.addEventListener("click", verificarPalabraClave);

inputClave.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        verificarPalabraClave();
    }
});

inputClave.addEventListener("input", () => {
    accesoConfirmado = null;
    btnIrPanel.style.display = "none";
    if (btnIrPeke) btnIrPeke.style.display = "none";
});

btnIrPanel.addEventListener("click", () => {
    if (accesoConfirmado !== "personal") {
        verificarPalabraClave();
        return;
    }

    seccionTablas.style.display = "block";
    cargarPersonalYTurnos();
    actualizarValidacionTiempoReal(formEmpleado, validarEmpleado, errorEmpleado);
    actualizarValidacionTiempoReal(formTurno, validarTurno, errorTurno);
    seccionTablas.scrollIntoView({ behavior: "smooth" });
});

btnOcultarPanel.addEventListener("click", () => {
    resetearEstadoAcceso();
});

btnIrPeke?.addEventListener("click", () => {
    if (accesoConfirmado !== "peke") {
        verificarPalabraClave();
        return;
    }
    mostrarPanelPeke();
});

btnOcultarPeke?.addEventListener("click", () => {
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

function limpiarEstilosValidacion(form, contenedorError) {
    Array.from(form.elements).forEach((el) => {
        el.classList?.remove("input-ok", "input-error");
    });
    contenedorError.replaceChildren();
}

function cancelarEdicionEmpleado() {
    idEmpleadoEnEdicion = null;
    formEmpleado.reset();
    formEmpleado.elements["rol"].value = "";
    limpiarEstilosValidacion(formEmpleado, errorEmpleado);
    if (tituloFormEmpleado) tituloFormEmpleado.textContent = "Agregar Empleado";
    if (btnSubmitEmpleado) btnSubmitEmpleado.textContent = "Agregar Empleado";
    if (btnCancelarEmpleado) btnCancelarEmpleado.style.display = "none";
    actualizarValidacionTiempoReal(formEmpleado, validarEmpleado, errorEmpleado);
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

    limpiarEstilosValidacion(formEmpleado, errorEmpleado);
    if (tituloFormEmpleado) tituloFormEmpleado.textContent = `Editar Empleado: ${emp.nombre}`;
    if (btnSubmitEmpleado) btnSubmitEmpleado.textContent = "Guardar cambios";
    if (btnCancelarEmpleado) btnCancelarEmpleado.style.display = "inline-block";

    formEmpleado.scrollIntoView({ behavior: "smooth", block: "center" });
    actualizarValidacionTiempoReal(formEmpleado, validarEmpleado, errorEmpleado);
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
            ok: nombre.length >= 3 && nombre.length <= 50 && /^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$/.test(nombre),
            error: "Debe tener entre 3 y 50 letras y contener solo letras y un único espacio entre palabras."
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
            error: "Escribí un número entre 500000 y 5000000."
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

    const resultados = validarEmpleado(formEmpleado);
    if (resultados.some((r) => !r.ok)) {
        mostrarResultadosValidacion(errorEmpleado, resultados);
        return;
    }

    const formData = new FormData(formEmpleado);

    const empleado = {
        nombre: String(formData.get("nombre") || "").trim(),
        dni: Number(String(formData.get("dni") || "").trim()),
        telefono: Number(String(formData.get("telefono") || "").trim()),
        rol: String(formData.get("rol") || "").trim(),
        sueldo_mensual: Number(String(formData.get("sueldo_mensual") || "").trim()),
        anio_ingreso: Number(String(formData.get("anio_ingreso") || "").trim()),
        cantidad_faltas: Number(String(formData.get("faltas") || "").trim())
    };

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

// --- TURNOS (ALTA + EDICIÓN PUT + BAJA, CON SELECCIÓN MANUAL DE EMPLEADOS) ---
const formTurno = document.getElementById("form-turno");
const errorTurno = document.getElementById("error-turno");
const tituloFormTurno = document.getElementById("titulo-form-turno");
const btnSubmitTurno = document.getElementById("btn-submit-turno");
const btnCancelarTurno = document.getElementById("btn-cancelar-turno");

function buscarTurnoOcupado(dia, horarioInicio, horarioFinal, excluirId = null) {
    const claveDia = normalizarClaveDia(dia);
    const inicioNorm = normalizarHora(horarioInicio);
    const finalNorm = normalizarHora(horarioFinal);

    return turnosCache.find((t) => {
        if (excluirId !== null && Number(t.id) === Number(excluirId)) return false;
        return (
            normalizarClaveDia(t.dia) === claveDia &&
            normalizarHora(t.horario_inicio) === inicioNorm &&
            normalizarHora(t.horario_final) === finalNorm
        );
    }) || null;
}

function mostrarAvisoTurnoOcupado(turnoExistente, mensajeBackend) {
    const wrap = document.createElement("div");
    wrap.className = "mensaje-error-form";

    const diaTexto = turnoExistente?.dia || normalizarDia(formTurno.elements["dia"].value);
    const inicioTexto = normalizarHora(turnoExistente?.horario_inicio || formTurno.elements["turno"].value.split("|")[0]);
    const finalTexto = normalizarHora(turnoExistente?.horario_final || formTurno.elements["turno"].value.split("|")[1]);

    const texto = document.createElement("span");
    texto.textContent =
        mensajeBackend ||
        `Ya existe un turno asignado para ${diaTexto} (${inicioTexto} a ${finalTexto}). Podés editarlo si querés.`;

    wrap.appendChild(texto);

    if (turnoExistente && turnoExistente.id !== undefined) {
        const btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "btn-azul";
        btnEditar.style.marginLeft = "10px";
        btnEditar.textContent = "Editar turno existente";
        btnEditar.addEventListener("click", () => iniciarEdicionTurno(turnoExistente.id));
        wrap.appendChild(btnEditar);
    }

    errorTurno.replaceChildren(wrap);
}

function cancelarEdicionTurno() {
    idTurnoEnEdicion = null;
    formTurno.reset();
    formTurno.elements["dia"].value = "";
    formTurno.elements["turno"].value = "";
    formTurno.elements["estado"].value = "";
    renderizarSelectorEmpleadosTurno(empleadosCache, []);
    limpiarEstilosValidacion(formTurno, errorTurno);
    if (tituloFormTurno) tituloFormTurno.textContent = "Agregar Turno";
    if (btnSubmitTurno) btnSubmitTurno.textContent = "Agregar Turno";
    if (btnCancelarTurno) btnCancelarTurno.style.display = "none";
    actualizarValidacionTiempoReal(formTurno, validarTurno, errorTurno);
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
    formTurno.elements["observaciones"].value = turno.observaciones || "";

    const idsAsignados = asignacionesCache
        .filter((rel) => Number(rel.turno_id) === Number(turno.id))
        .map((rel) => Number(rel.empleado_id));
    renderizarSelectorEmpleadosTurno(empleadosCache, idsAsignados);

    limpiarEstilosValidacion(formTurno, errorTurno);
    if (tituloFormTurno) tituloFormTurno.textContent = `Editar Turno: ${turno.dia}`;
    if (btnSubmitTurno) btnSubmitTurno.textContent = "Guardar cambios";
    if (btnCancelarTurno) btnCancelarTurno.style.display = "inline-block";

    formTurno.scrollIntoView({ behavior: "smooth", block: "center" });
    actualizarValidacionTiempoReal(formTurno, validarTurno, errorTurno);
}

btnCancelarTurno?.addEventListener("click", cancelarEdicionTurno);

function validarTurno(form) {
    const dia = normalizarDia(form.elements["dia"].value);
    const horario = form.elements["turno"].value;
    const estado = form.elements["estado"].value;
    const empleadosSeleccionados = Array.from(
        form.querySelectorAll('input[name="empleados_ids"]:checked')
    ).map((cb) => Number(cb.value));
    const cant = empleadosSeleccionados.length;
    const contenedorChecks = document.getElementById("selector-empleados-turno");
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
            input: form.elements["estado"],
            campo: "Estado",
            ok: estado === "true" || estado === "false",
            error: "Elegí si el estado es Presente o Ausente."
        },
        {
            input: contenedorChecks,
            campo: "Empleados Asignados",
            ok: cant >= 1 && cant <= 30,
            error: "Seleccioná al menos 1 empleado para este turno."
        },
        {
            input: form.elements["observaciones"],
            campo: "Observaciones",
            ok: obs === "" || obs.length >= 3,
            error: "Debe tener al menos 3 caracteres (o dejarse vacía)."
        }
    ];

    resultados.forEach((r) => {
        if (!r.input) return;
        r.input.classList.remove("input-ok", "input-error");
        r.input.classList.add(r.ok ? "input-ok" : "input-error");
    });

    return resultados;
}

formTurno.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorTurno.replaceChildren();

    const resultados = validarTurno(formTurno);
    if (resultados.some((r) => !r.ok)) {
        mostrarResultadosValidacion(errorTurno, resultados);
        return;
    }

    const formData = new FormData(formTurno);
    const diaNormalizado = normalizarDia(formData.get("dia"));
    const turnoRaw = String(formData.get("turno") || "11:00|16:00");
    const [horarioInicio, horarioFinal] = turnoRaw.split("|");
    const empleadosSeleccionados = Array.from(
        formTurno.querySelectorAll('input[name="empleados_ids"]:checked')
    ).map((cb) => Number(cb.value));

    try {
        const resTurnos = await fetch(`${API_BASE_URL}/turnos`);
        if (resTurnos.ok) {
            turnosCache = await resTurnos.json();
        }
    } catch (_) {
        // Si falla el refresh, igual se valida con lo cacheado y en el backend
    }

    const duplicado = buscarTurnoOcupado(
        diaNormalizado,
        horarioInicio,
        horarioFinal,
        idTurnoEnEdicion
    );
    if (duplicado) {
        formTurno.elements["dia"].classList.add("input-error");
        formTurno.elements["turno"].classList.add("input-error");
        mostrarAvisoTurnoOcupado(duplicado);
        return;
    }

    const turno = {
        dia: diaNormalizado,
        horario_inicio: horarioInicio,
        horario_final: horarioFinal,
        activo: formData.get("estado") === "true",
        cantidad_empleados: empleadosSeleccionados.length,
        observaciones: formData.get("observaciones").trim() || null
    };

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
            if (res.status === 409) {
                const existente = buscarTurnoOcupado(
                    diaNormalizado,
                    horarioInicio,
                    horarioFinal,
                    idTurnoEnEdicion
                );
                formTurno.elements["dia"].classList.add("input-error");
                formTurno.elements["turno"].classList.add("input-error");
                mostrarAvisoTurnoOcupado(existente, data.error);
                return;
            }
            errorTurno.textContent = data.error || `Error HTTP ${res.status}`;
            return;
        }

        const turnoIdGuardado = esEdicion ? idTurnoEnEdicion : Number(data.id);

        if (esEdicion) {
            await borrarAsignacionesTurno(turnoIdGuardado);
        }

        await Promise.all(
            empleadosSeleccionados.map((empId) =>
                fetch(`${API_BASE_URL}/empleados-turnos`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        empleado_id: empId,
                        turno_id: turnoIdGuardado,
                        asistencia_empleado: "Presente",
                        horas_extras: 0,
                        feriados: false
                    })
                })
            )
        );

        cancelarEdicionTurno();
        await cargarPersonalYTurnos();
    } catch (err) {
        console.error("Error al guardar turno:", err);
        errorTurno.textContent = "No se pudo conectar con el servidor.";
    }
});

// Valida en tiempo real y actualiza bordes verde/rojo + lista debajo de cada formulario
function actualizarValidacionTiempoReal(form, fnValidar, contenedorErrores) {
    const resultados = fnValidar(form);
    mostrarResultadosValidacion(contenedorErrores, resultados);
}

function vincularValidacionEnVivo(form, fnValidar, contenedorErrores) {
    const handler = () => actualizarValidacionTiempoReal(form, fnValidar, contenedorErrores);
    form.addEventListener("input", handler);
    form.addEventListener("change", handler);
}

function limitarSoloNumeros(input, maxDigitos) {
    if (!input) return;
    input.addEventListener("input", () => {
        const soloDigitos = input.value.replace(/\D/g, "");
        input.value = soloDigitos.slice(0, maxDigitos);
    });
}

function limitarDecimal(input, maxEnteros, maxDecimales = 2) {
    if (!input) return;
    input.addEventListener("input", () => {
        // Deja solo dígitos y punto decimal
        let limpio = input.value.replace(/[^0-9.]/g, "");
        const partes = limpio.split(".");
        if (partes.length > 2) {
            limpio = partes[0] + "." + partes.slice(1).join("");
        }
        const [enteros, decimales] = limpio.split(".");
        const entRecortado = enteros.slice(0, maxEnteros);
        input.value = decimales !== undefined
            ? `${entRecortado}.${decimales.slice(0, maxDecimales)}`
            : entRecortado;
    });
}

limitarSoloNumeros(formEmpleado.elements["dni"], 8);
limitarSoloNumeros(formEmpleado.elements["telefono"], 15);
limitarSoloNumeros(formEmpleado.elements["anio_ingreso"], 4);
limitarDecimal(formEmpleado.elements["sueldo_mensual"], 7, 2);
limitarSoloNumeros(formEmpleado.elements["faltas"], 3);

function bloquearTeclasNoNumericas(input, permitirDecimal = false) {
    if (!input) return;
    input.addEventListener("keydown", (e) => {
        const teclasBloqueadas = permitirDecimal
            ? ["e", "E", "+", "-"]
            : ["e", "E", "+", "-", ".", ","];
        if (teclasBloqueadas.includes(e.key)) {
            e.preventDefault();
        }
    });
}

bloquearTeclasNoNumericas(formEmpleado.elements["anio_ingreso"], false);
bloquearTeclasNoNumericas(formEmpleado.elements["faltas"], false);
bloquearTeclasNoNumericas(formEmpleado.elements["sueldo_mensual"], true);

vincularValidacionEnVivo(formEmpleado, validarEmpleado, errorEmpleado);
vincularValidacionEnVivo(formTurno, validarTurno, errorTurno);

async function borrarAsignacionesTurno(turnoId) {
    const previas = asignacionesCache.filter((rel) => Number(rel.turno_id) === Number(turnoId));
    return Promise.all(
        previas.map((rel) => fetch(`${API_BASE_URL}/empleados-turnos/${rel.id}`, { method: "DELETE" }))
    );
}

async function eliminarRegistro(recurso, id, { contenedorError, etiqueta, mensajeConflicto, idEnEdicion, cancelarEdicion }) {
    contenedorError.replaceChildren();
    try {
        const res = await fetch(`${API_BASE_URL}/${recurso}/${id}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const motivo =
                res.status === 400 || res.status === 409
                    ? mensajeConflicto
                    : data.error || `Error HTTP ${res.status}`;
            mostrarResultadosValidacion(contenedorError, [
                { campo: etiqueta, ok: false, error: motivo }
            ]);
            contenedorError.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        if (idEnEdicion !== null && Number(idEnEdicion) === Number(id)) {
            cancelarEdicion();
        }
        await cargarPersonalYTurnos();
    } catch (err) {
        console.error(`Error al eliminar ${recurso}:`, err);
        contenedorError.textContent = "No se pudo conectar con el servidor.";
    }
}

function eliminarEmpleadoPorId(idEmpleado) {
    return eliminarRegistro("empleados", idEmpleado, {
        contenedorError: errorEmpleado,
        etiqueta: "Eliminar Empleado",
        mensajeConflicto: "No se puede eliminar este empleado porque tiene turnos asignados. Quitalo primero de sus turnos.",
        idEnEdicion: idEmpleadoEnEdicion,
        cancelarEdicion: cancelarEdicionEmpleado,
    });
}

async function desasignarEmpleadosDeTurno(idTurno) {
    errorTurno.replaceChildren();
    const respuestas = await borrarAsignacionesTurno(idTurno);
    if (!respuestas.length) return;
    if (respuestas.some((r) => !r.ok)) {
        errorTurno.textContent = "No se pudieron quitar todas las asignaciones del turno.";
        return;
    }
    if (idTurnoEnEdicion !== null && Number(idTurnoEnEdicion) === Number(idTurno)) {
        cancelarEdicionTurno();
    }
    await cargarPersonalYTurnos();
}

function eliminarTurnoPorId(idTurno) {
    return eliminarRegistro("turnos", idTurno, {
        contenedorError: errorTurno,
        etiqueta: "Eliminar Turno",
        mensajeConflicto: "No se puede eliminar este turno porque tiene empleados asignados. Tocá 'Desasignar' primero.",
        idEnEdicion: idTurnoEnEdicion,
        cancelarEdicion: cancelarEdicionTurno,
    });
}