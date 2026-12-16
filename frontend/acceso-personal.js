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


const formEmpleado = document.getElementById("form-empleado");

formEmpleado.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Obtener los datos del formulario
    const formData = new FormData(formEmpleado);

    const empleado = {
        nombre: formData.get("nombre"),
        dni: formData.get("dni"),
        telefono: formData.get("telefono"),
        rol: formData.get("rol"),
        sueldo_mensual: Number(formData.get("sueldo_mensual")),
        anio_ingreso: Number(formData.get("anio_ingreso")),
        cantidad_faltas: Number(formData.get("faltas"))
    };

    try {
        const res = await fetch(`${API_BASE_URL}/empleados`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(empleado)
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();


        // Limpiar el formulario
        formEmpleado.reset();

        // Actualizar la tabla de empleados, si tenés esta función
        cargarEmpleados();

    } catch (err) {
        console.error("Error al crear empleado:", err);
        alert("No se pudo crear el empleado.");
    }
});


const formTurno = document.getElementById("form-turno");

formTurno.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Obtener los datos del formulario
    const formData = new FormData(formTurno);

    const turno = {
        dia: formData.get("dia"),
        horario_inicio: formData.get("horario_inicio"),
        horario_final: formData.get("horario_final"),
        activo: formData.get("estado") === "true",
        cantidad_empleados: Number(formData.get("cant_empleados")),
        observaciones: formData.get("observaciones")
    };

    try {
        const res = await fetch(`${API_BASE_URL}/turnos`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(turno)
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();


        // Limpiar el formulario
        formTurno.reset();

        // Actualizar la tabla de turnos
        cargarTurnos();

    } catch (err) {
        console.error("Error al crear turno:", err);
        alert("No se pudo crear el turno.");
    }
});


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