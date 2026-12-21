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

// Bandera en memoria: solo pasa a true al acertar la clave en la sesión actual
let claveValidada = false;

// Restablece el formulario y oculta tanto el botón de acceso al panel como las tablas
function resetearEstadoAcceso() {
    claveValidada = false;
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

// Consulta /api/empleados, formatea el sueldo mensual en formato argentino con dos decimales
// y completa el tbody; si no hay registros o falla la petición, muestra un mensaje en toda la fila
async function cargarEmpleados() {
    const tbody = document.getElementById("tbody-empleados");
    try {
        tbody.innerHTML = '<tr><td colspan="8">Cargando empleados...</td></tr>';
        const res = await fetch(`${API_BASE_URL}/empleados`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const empleados = await res.json();

        if (!empleados.length) {
            tbody.innerHTML = '<tr><td colspan="8">No hay empleados registrados.</td></tr>';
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
            const celdaEliminar = document.createElement("td");
            celdaEliminar.innerHTML = '<button type="button" onclick="eliminarEmpleado(this)">Eliminar</button>';
            fila.appendChild(celdaEliminar);
            tbody.appendChild(fila);
        });
    } catch (err) {
        console.error("Error al cargar empleados:", err);
        tbody.innerHTML = '<tr><td colspan="8">No se pudieron cargar los empleados.</td></tr>';
    }
}

// Consulta /api/turnos, traduce el booleano activo a etiqueta de estado y rellena el tbody
async function cargarTurnos() {
    const tbody = document.getElementById("tbody-turnos");
    try {
        tbody.innerHTML = '<tr><td colspan="7">Cargando turnos...</td></tr>';
        const res = await fetch(`${API_BASE_URL}/turnos`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const turnos = await res.json();

        if (!turnos.length) {
            tbody.innerHTML = '<tr><td colspan="7">No hay turnos registrados.</td></tr>';
            return;
        }

        tbody.replaceChildren();
        turnos.forEach((turno) => {
            const fila = document.createElement("tr");
            const estado = document.createElement("span");
            estado.className = turno.activo ? "badge-activo" : "badge-inactivo";
            estado.textContent = turno.activo ? "Activo" : "Expirado";

            const valores = [
                turno.id,
                turno.dia,
                turno.horario_inicio,
                turno.horario_final,
                estado,
                turno.cantidad_empleados,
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
            const celdaAccion = document.createElement("td");
            celdaAccion.innerHTML = '<button type="button" onclick="eliminarTurno(this)">Eliminar</button>';
            fila.appendChild(celdaAccion);
            console.log("Fila de turno creada:", fila);
            tbody.appendChild(fila);
        });
    } catch (err) {
        console.error("Error al cargar turnos:", err);
        tbody.innerHTML = '<tr><td colspan="7">No se pudieron cargar los turnos.</td></tr>';
    }
}

btnValidar.addEventListener("click", verificarPalabraClave);

// Permite enviar la validación con Enter sin tener un <form> tradicional
inputClave.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        verificarPalabraClave();
    }
});

// Vuelve a chequear la bandera y el input antes de mostrar el panel, pedir ambas tablas
// y hacer scroll suave hasta la sección
btnIrPanel.addEventListener("click", () => {
    if (!claveValidada || inputClave.value.trim() !== PALABRA_CLAVE) {
        verificarPalabraClave();
        return;
    }

    seccionTablas.style.display = "block";
    cargarEmpleados();
    cargarTurnos();
    seccionTablas.scrollIntoView({ behavior: "smooth" });
});

btnOcultarPanel.addEventListener("click", () => {
    resetearEstadoAcceso();
});

// pageshow cubre también cuando el usuario vuelve atrás/adelante usando el caché del navegador
window.addEventListener("DOMContentLoaded", resetearEstadoAcceso);
window.addEventListener("pageshow", resetearEstadoAcceso);

// Referencias al formulario de empleados y al párrafo donde se muestran sus errores
const formEmpleado = document.getElementById("form-empleado");
const errorEmpleado = document.getElementById("error-empleado");

// Evalúa todos los campos del empleado a la vez, marca cada input en verde o rojo
// y devuelve el detalle completo de cuáles están bien y cuáles mal
function validarEmpleado(form) {
    const nombre = form.elements["nombre"].value.trim();
    const dniStr = form.elements["dni"].value.trim();
    const telStr = form.elements["telefono"].value.trim();
    const rol = form.elements["rol"].value.trim().toLowerCase();
    const sueldo = Number(form.elements["sueldo_mensual"].value);
    const anio = Number(form.elements["anio_ingreso"].value);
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
          ok: !isNaN(sueldo) && sueldo >= 500000 && sueldo <= 5000000,
          error: "Debe estar entre $500.000 y $5.000.000."
        },
        {
          input: form.elements["anio_ingreso"],
          campo: "Año de Ingreso",
          ok: Number.isInteger(anio) && anio >= 2020 && anio <= 2026,
          error: "Debe estar entre 2020 y 2026."
        },
        {
          input: form.elements["faltas"],
          campo: "Faltas",
          ok: faltasStr !== "" && Number.isInteger(faltas) && faltas >= 0 && faltas <= 100,
          error: "Debe ser un número entero entre 0 y 100."
        }
    ];

    // Pinta cada input en verde o rojo según su resultado
    resultados.forEach((r) => {
        r.input.classList.remove("input-ok", "input-error");
        r.input.classList.add(r.ok ? "input-ok" : "input-error");
    });

    return resultados;
}

// Dibuja la lista completa de campos (bien y mal) dentro del contenedor indicado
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

    // Obtener los datos del formulario
    const formData = new FormData(formEmpleado);

    const empleado = {
        nombre: formData.get("nombre").trim(),
        dni: formData.get("dni").trim(),
        telefono: formData.get("telefono").trim(),
        rol: formData.get("rol").trim(),
        sueldo_mensual: Number(formData.get("sueldo_mensual")),
        anio_ingreso: Number(formData.get("anio_ingreso")),
        cantidad_faltas: Number(formData.get("faltas"))
    };

    // Valida todos los campos juntos; si alguno falla, muestra el detalle completo y frena el envío
    const resultados = validarEmpleado(formEmpleado);
    if (resultados.some((r) => !r.ok)) {
        mostrarResultadosValidacion(errorEmpleado, resultados);
        return;
    }

    // Convierte DNI y teléfono a número una vez verificado que solo contienen dígitos
    empleado.dni = Number(empleado.dni);
    empleado.telefono = Number(empleado.telefono);

    try {
        const res = await fetch(`${API_BASE_URL}/empleados`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(empleado)
        });

        // Lee la respuesta JSON del servidor para mostrar el motivo si hubo error (ej. DNI duplicado)
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            errorEmpleado.textContent = data.error || `Error HTTP ${res.status}`;
            return;
        }


        // Limpiar el formulario
        formEmpleado.reset();
        resultados.forEach((r) => r.input.classList.remove("input-ok", "input-error"));

        // Actualizar la tabla de empleados, si tenés esta función
        cargarEmpleados();

    } catch (err) {
        console.error("Error al crear empleado:", err);
        errorEmpleado.textContent = "No se pudo conectar con el servidor.";
    }
});

// Referencias al formulario de turnos y al párrafo donde se muestran sus errores
const formTurno = document.getElementById("form-turno");
const errorTurno = document.getElementById("error-turno");

// Evalúa todos los campos del turno a la vez, marca cada input en verde o rojo
// y devuelve el detalle completo de cuáles están bien y cuáles mal
function validarTurno(form) {
    const diasValidos = ["lunes", "martes", "miercoles", "miércoles", "jueves", "viernes", "sabado", "sábado", "domingo"];
    const dia = form.elements["dia"].value.trim().toLowerCase();
    const inicio = form.elements["horario_inicio"].value;
    const final = form.elements["horario_final"].value;
    const cant = Number(form.elements["cant_empleados"].value);
    const obs = form.elements["observaciones"].value.trim();

    const resultados = [
        {
            input: form.elements["dia"],
            campo: "Día",
            ok: diasValidos.includes(dia),
            error: "Debe ser un día válido de la semana (Lunes a Domingo)."
        },
        {
            input: form.elements["horario_inicio"],
            campo: "Horario Inicio",
            ok: inicio !== "" && inicio >= "11:00",
            error: "Debe iniciar desde las 11:00 en adelante."
        },
        {
            input: form.elements["horario_final"],
            campo: "Horario Final",
            ok: final !== "" && (final > inicio || final <= "01:00"),
            error: "Debe finalizar después del horario de inicio o hasta las 01:00."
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

    // Pinta cada input en verde o rojo según su resultado
    resultados.forEach((r) => {
        r.input.classList.remove("input-ok", "input-error");
        r.input.classList.add(r.ok ? "input-ok" : "input-error");
    });

    return resultados;
}

formTurno.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorTurno.replaceChildren();

    // Obtener los datos del formulario
    const formData = new FormData(formTurno);

    const turno = {
        dia: formData.get("dia").trim(),
        horario_inicio: formData.get("horario_inicio"),
        horario_final: formData.get("horario_final"),
        activo: formData.get("estado") === "true",
        cantidad_empleados: Number(formData.get("cant_empleados")),
        observaciones: formData.get("observaciones").trim() || null
    };

    // Valida todos los campos juntos; si alguno falla, muestra el detalle completo y frena el envío
    const resultados = validarTurno(formTurno);
    if (resultados.some((r) => !r.ok)) {
        mostrarResultadosValidacion(errorTurno, resultados);
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/turnos`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(turno)
        });

        // Lee la respuesta JSON del servidor para mostrar el motivo si rechazó el turno
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            errorTurno.textContent = data.error || `Error HTTP ${res.status}`;
            return;
        }


        // Limpiar el formulario
        formTurno.reset();
        resultados.forEach((r) => r.input.classList.remove("input-ok", "input-error"));

        // Actualizar la tabla de turnos
        cargarTurnos();

    } catch (err) {
        console.error("Error al crear turno:", err);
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

async function eliminarEmpleado(button) {
    const fila = button.closest("tr");
    const idEmpleado = fila.cells[0].textContent;
    await fetch(`${API_BASE_URL}/empleados/${idEmpleado}`, {
        method: "DELETE"
    });
    fila.remove();
}

async function eliminarTurno(button) {
    const fila = button.closest("tr");
    const idTurno = fila.cells[0].textContent;
    await fetch(`${API_BASE_URL}/turnos/${idTurno}`, {
        method: "DELETE"
    });
    fila.remove();
}