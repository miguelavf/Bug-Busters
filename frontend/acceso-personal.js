const PALABRA_CLAVE = "CICLON1908";
const inputClave = document.getElementById("clave-acceso");
const btnValidar = document.getElementById("btn-validar-clave");
const mensajeClave = document.getElementById("mensaje-clave");
const btnIrPanel = document.getElementById("btn-ir-panel");
const seccionTablas = document.getElementById("seccion-tablas-personal");
const btnOcultarPanel = document.getElementById("btn-ocultar-panel");

let claveValidada = false;

function resetearEstadoAcceso() {
    claveValidada = false;
    sessionStorage.removeItem("accesoPersonalAutorizado");
    sessionStorage.removeItem("mostrarTablasPersonal");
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

async function cargarEmpleados() {
    const tbody = document.getElementById("tbody-empleados");
    try {
        const res = await fetch("/api/empleados");
        if (!res.ok) throw new Error();
        const empleados = await res.json();

        if (!empleados.length) {
            tbody.innerHTML = '<tr><td colspan="8">No hay empleados registrados.</td></tr>';
            return;
        }

        tbody.innerHTML = empleados.map(emp => `
            <tr>
                <td>${emp.id}</td>
                <td>${emp.nombre}</td>
                <td>${emp.dni}</td>
                <td>${emp.telefono}</td>
                <td>${emp.rol}</td>
                <td>$${Number(emp.sueldo_mensual).toLocaleString("es-AR", { minimumFractionDigits: 2 })}</td>
                <td>${emp.anio_ingreso}</td>
                <td>${emp.cantidad_faltas}</td>
            </tr>
        `).join("");
    } catch {
        tbody.innerHTML = '<tr><td colspan="8">No se pudieron cargar los empleados.</td></tr>';
    }
}

async function cargarTurnos() {
    const tbody = document.getElementById("tbody-turnos");
    try {
        const res = await fetch("/api/turnos");
        if (!res.ok) throw new Error();
        const turnos = await res.json();

        if (!turnos.length) {
            tbody.innerHTML = '<tr><td colspan="7">No hay turnos registrados.</td></tr>';
            return;
        }

        tbody.innerHTML = turnos.map(turno => `
            <tr>
                <td>${turno.id}</td>
                <td>${turno.dia}</td>
                <td>${turno.horario_inicio}</td>
                <td>${turno.horario_final}</td>
                <td>
                    <span class="${turno.activo ? "badge-activo" : "badge-inactivo"}">
                        ${turno.activo ? "Activo" : "Expirado"}
                    </span>
                </td>
                <td>${turno.cantidad_empleados}</td>
                <td>${turno.observaciones ? turno.observaciones : "-"}</td>
            </tr>
        `).join("");
    } catch {
        tbody.innerHTML = '<tr><td colspan="7">No se pudieron cargar los turnos.</td></tr>';
    }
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
    cargarEmpleados();
    cargarTurnos();
    seccionTablas.scrollIntoView({ behavior: "smooth" });
});

btnOcultarPanel.addEventListener("click", () => {
    resetearEstadoAcceso();
});

window.addEventListener("DOMContentLoaded", resetearEstadoAcceso);
window.addEventListener("pageshow", resetearEstadoAcceso);