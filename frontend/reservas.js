document.addEventListener("DOMContentLoaded", function () {
    const API_RESERVAS = "http://localhost:3000/api/reservas";
    const API_MESAS = "http://localhost:3000/api/mesas";
    const STORAGE_KEY = "el_cuervo_reservas_propias";

    const buscarFecha = document.getElementById("buscar-fecha");
    const buscarHora = document.getElementById("buscar-hora");
    const btnBuscar = document.getElementById("btn-buscar-disponibilidad");
    const btnLimpiar = document.getElementById("btn-limpiar-busqueda");
    const estadoDisponibilidad = document.getElementById("estado-disponibilidad");

    const btnToggleReserva = document.getElementById("btn-toggle-reserva");
    const btnCancelarReserva = document.getElementById("btn-cancelar-reserva");
    const formulario = document.getElementById("form-reserva");
    const selectMesa = document.getElementById("mesa-select");
    const inputFecha = document.getElementById("fecha-reserva");
    const inputHora = document.getElementById("hora-reserva");
    const inputNombre = document.getElementById("nombre-cliente");
    const inputPersonas = document.getElementById("cantidad-personas");
    const inputTelefono = document.getElementById("telefono-contacto");
    const inputCodigo = document.getElementById("codigo-reserva");
    const inputObservaciones = document.getElementById("observaciones-reserva");
    const listaContenedor = document.getElementById("reservas-lista");

    let reservasActuales = [];
    let mesasDisponibles = [];
    const infoMesas = {};

    function obtenerIdsPropios() {
        let ids = [];
        const raw = localStorage.getItem(STORAGE_KEY);

        if (raw) {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    ids = parsed;
                }
            } catch (err) {
                ids = [];
            }
        }

        return ids;
    }

    function guardarIdsPropios(ids) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    }

    function esReservaPropia(id) {
        const ids = obtenerIdsPropios();
        let encontrada = false;
        let i = 0;

        while (i < ids.length) {
            if (Number(ids[i]) === Number(id)) {
                encontrada = true;
            }
            i = i + 1;
        }

        return encontrada;
    }

    function registrarIdPropio(id) {
        const ids = obtenerIdsPropios();
        if (!esReservaPropia(id)) {
            ids.push(Number(id));
            guardarIdsPropios(ids);
        }
    }

    function quitarIdPropio(id) {
        const idsActuales = obtenerIdsPropios();
        const nuevosIds = [];
        let i = 0;

        while (i < idsActuales.length) {
            if (Number(idsActuales[i]) !== Number(id)) {
                nuevosIds.push(Number(idsActuales[i]));
            }
            i = i + 1;
        }

        guardarIdsPropios(nuevosIds);
    }

    function normalizarFecha(valor) {
        return String(valor || "").slice(0, 10);
    }

    function normalizarHora(valor) {
        return String(valor || "").slice(0, 5);
    }

    function hayConflictoReserva(mesaId, fecha, hora) {
        const fechaBuscada = normalizarFecha(fecha);
        const horaBuscada = normalizarHora(hora);
        let conflicto = false;
        let i = 0;

        while (i < reservasActuales.length) {
            const r = reservasActuales[i];
            const mismaMesa = Number(r.mesa_id) === Number(mesaId);
            const mismaFecha = normalizarFecha(r.fecha_reserva) === fechaBuscada;
            const mismaHora = normalizarHora(r.hora_reserva) === horaBuscada;

            if (mismaMesa && mismaFecha && mismaHora) {
                conflicto = true;
            }
            i = i + 1;
        }

        return conflicto;
    }

    function abrirFormulario() {
        formulario.hidden = false;
        btnToggleReserva.textContent = "Ocultar formulario";
    }

    function cerrarFormulario() {
        formulario.hidden = true;
        formulario.reset();
        btnToggleReserva.textContent = "Hacer una reserva";
    }

    async function cargarMesas() {
        selectMesa.innerHTML = "";
        mesasDisponibles = [];

        try {
            const res = await fetch(API_MESAS);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const mesas = await res.json();
            let i = 0;

            while (i < mesas.length) {
                const mesa = mesas[i];
                infoMesas[mesa.id] = mesa;

                if (mesa.en_servicio !== false) {
                    mesasDisponibles.push(mesa);
                    const option = document.createElement("option");
                    option.value = mesa.id;
                    option.textContent = `Mesa ${mesa.numero} (${mesa.sector}, cap. ${mesa.capacidad})`;
                    selectMesa.appendChild(option);
                }
                i = i + 1;
            }
        } catch (err) {
            const optionErr = document.createElement("option");
            optionErr.value = "";
            optionErr.textContent = "No se pudieron cargar las mesas";
            selectMesa.appendChild(optionErr);
        }
    }

    function actualizarEstadoDisponibilidad() {
        const fecha = buscarFecha.value;
        const hora = buscarHora.value;

        if (!fecha || !hora) {
            estadoDisponibilidad.textContent = "";
            return;
        }

        const libres = [];
        let i = 0;

        while (i < mesasDisponibles.length) {
            const mesa = mesasDisponibles[i];
            if (!hayConflictoReserva(mesa.id, fecha, hora)) {
                libres.push(`Mesa ${mesa.numero}`);
            }
            i = i + 1;
        }

        if (libres.length > 0) {
            estadoDisponibilidad.textContent = `Disponibles el ${normalizarFecha(fecha)} a las ${normalizarHora(hora)}: ${libres.join(", ")}.`;
        } else {
            estadoDisponibilidad.textContent = `No hay mesas libres el ${normalizarFecha(fecha)} a las ${normalizarHora(hora)}.`;
        }
    }

    async function eliminarReservaPropia(id) {
        if (esReservaPropia(id)) {
            try {
                const res = await fetch(`${API_RESERVAS}/${id}`, {
                    method: "DELETE"
                });
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                quitarIdPropio(id);
                await cargarReservas();
                actualizarEstadoDisponibilidad();
            } catch (err) {
                alert("No se pudo eliminar la reserva de la base de datos.");
            }
        }
    }

    function crearTarjetaReserva(reserva) {
        const card = document.createElement("article");
        card.className = "reserva-card";

        const mesa = infoMesas[reserva.mesa_id];
        const textoMesa = mesa ? `Mesa ${mesa.numero} (${mesa.sector})` : `Mesa ID ${reserva.mesa_id}`;

        const titulo = document.createElement("h3");
        titulo.className = "reserva-cliente";
        titulo.textContent = `${reserva.nombre_cliente} · ${textoMesa}`;

        const meta = document.createElement("p");
        meta.className = "reserva-meta";
        meta.textContent = `Fecha: ${normalizarFecha(reserva.fecha_reserva)} · Hora: ${normalizarHora(reserva.hora_reserva)} · Personas: ${reserva.cantidad_personas} · Código: ${reserva.codigo_reserva}`;

        const contacto = document.createElement("p");
        contacto.className = "reserva-contacto";
        contacto.textContent = `Tel: ${reserva.telefono_contacto}`;

        const obs = document.createElement("p");
        obs.className = "reserva-obs";
        obs.textContent = reserva.observaciones_comentarios || "";

        card.append(titulo, meta, contacto, obs);

        if (esReservaPropia(reserva.id)) {
            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "reserva-btn-eliminar";
            btnEliminar.textContent = "Cancelar mi reserva";
            btnEliminar.addEventListener("click", function () {
                eliminarReservaPropia(reserva.id);
            });
            card.appendChild(btnEliminar);
        }

        return card;
    }

    function renderizarReservas(lista) {
        listaContenedor.innerHTML = "";

        if (!lista || lista.length === 0) {
            const vacio = document.createElement("p");
            vacio.textContent = "No hay reservas para mostrar.";
            listaContenedor.appendChild(vacio);
        } else {
            let i = 0;
            while (i < lista.length) {
                listaContenedor.appendChild(crearTarjetaReserva(lista[i]));
                i = i + 1;
            }
        }
    }

    function filtrarReservas() {
        const fechaFiltro = buscarFecha.value;
        const horaFiltro = buscarHora.value;
        const filtradas = [];
        let i = 0;

        while (i < reservasActuales.length) {
            const r = reservasActuales[i];
            const coincideFecha = !fechaFiltro || normalizarFecha(r.fecha_reserva) === normalizarFecha(fechaFiltro);
            const coincideHora = !horaFiltro || normalizarHora(r.hora_reserva) === normalizarHora(horaFiltro);

            if (coincideFecha && coincideHora) {
                filtradas.push(r);
            }
            i = i + 1;
        }

        renderizarReservas(filtradas);
        actualizarEstadoDisponibilidad();
    }

    async function cargarReservas() {
        listaContenedor.innerHTML = "";
        const cargando = document.createElement("p");
        cargando.textContent = "Cargando reservas...";
        listaContenedor.appendChild(cargando);

        try {
            const res = await fetch(API_RESERVAS);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            reservasActuales = await res.json();
            filtrarReservas();
        } catch (err) {
            listaContenedor.innerHTML = "";
            const errMsg = document.createElement("p");
            errMsg.textContent = "No se pudieron cargar las reservas desde el servidor.";
            listaContenedor.appendChild(errMsg);
        }
    }

    btnBuscar.addEventListener("click", function () {
        if (buscarFecha.value) {
            inputFecha.value = buscarFecha.value;
        }
        if (buscarHora.value) {
            inputHora.value = buscarHora.value;
        }
        filtrarReservas();
    });

    btnLimpiar.addEventListener("click", function () {
        buscarFecha.value = "";
        buscarHora.value = "";
        estadoDisponibilidad.textContent = "";
        renderizarReservas(reservasActuales);
    });

    btnToggleReserva.addEventListener("click", function () {
        if (formulario.hidden) {
            if (buscarFecha.value && !inputFecha.value) {
                inputFecha.value = buscarFecha.value;
            }
            if (buscarHora.value && !inputHora.value) {
                inputHora.value = buscarHora.value;
            }
            abrirFormulario();
        } else {
            cerrarFormulario();
        }
    });

    btnCancelarReserva.addEventListener("click", function () {
        cerrarFormulario();
    });

    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const mesaId = Number(selectMesa.value);
        const fechaReserva = inputFecha.value;
        const horaReserva = inputHora.value;

        if (hayConflictoReserva(mesaId, fechaReserva, horaReserva)) {
            alert("Ya existe una reserva para esa mesa en ese día y horario. Elegí otra mesa, fecha u hora.");
            return;
        }

        const payload = {
            mesa_id: mesaId,
            codigo_reserva: inputCodigo.value.trim(),
            nombre_cliente: inputNombre.value.trim(),
            cantidad_personas: Number(inputPersonas.value),
            fecha_reserva: fechaReserva,
            hora_reserva: horaReserva,
            telefono_contacto: inputTelefono.value.trim(),
            observaciones_comentarios: inputObservaciones.value.trim() || null
        };

        try {
            const res = await fetch(API_RESERVAS, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            const creada = await res.json();
            if (creada && creada.id) {
                registrarIdPropio(creada.id);
            }

            cerrarFormulario();
            await cargarReservas();
        } catch (err) {
            alert("No se pudo guardar la reserva en la base de datos.");
        }
    });

    cargarMesas().then(function () {
        cargarReservas();
    });
});