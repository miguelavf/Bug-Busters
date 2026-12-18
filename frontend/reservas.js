document.addEventListener("DOMContentLoaded", function () {
    // Endpoints de reservas y mesas del backend y clave de localStorage para marcar reservas creadas acá
    const API_RESERVAS = "http://localhost:3000/api/reservas";
    const API_MESAS = "http://localhost:3000/api/mesas";
    const STORAGE_KEY = "el_cuervo_reservas_propias";

    // Franjas de apertura del local según el footer: 11:00 a 16:00 y 18:30 a 01:00 cada 30 minutos
    const HORARIOS_APERTURA = [
        "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00",
        "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00", "23:30",
        "00:00", "00:30", "01:00"
    ];

    // Referencias a los controles de búsqueda de disponibilidad
    const buscarFecha = document.getElementById("buscar-fecha");
    const buscarHora = document.getElementById("buscar-hora");
    const btnBuscar = document.getElementById("btn-buscar-disponibilidad");
    const btnLimpiar = document.getElementById("btn-limpiar-busqueda");
    const estadoDisponibilidad = document.getElementById("estado-disponibilidad");

    // Referencias al botón, formulario y campos para crear/editar una reserva
    const btnToggleReserva = document.getElementById("btn-toggle-reserva");
    const btnCancelarReserva = document.getElementById("btn-cancelar-reserva");
    const formulario = document.getElementById("form-reserva");
    const btnSubmitReserva = formulario.querySelector('button[type="submit"]');
    const selectMesa = document.getElementById("mesa-select");
    const inputFecha = document.getElementById("fecha-reserva");
    const inputHora = document.getElementById("hora-reserva");
    const inputNombre = document.getElementById("nombre-cliente");
    const inputPersonas = document.getElementById("cantidad-personas");
    const inputTelefono = document.getElementById("telefono-contacto");
    const inputCodigo = document.getElementById("codigo-reserva");
    const inputObservaciones = document.getElementById("observaciones-reserva");
    const listaContenedor = document.getElementById("reservas-lista");

    // Caché en memoria de reservas cargadas, mesas habilitadas y diccionario { [idMesa]: objetoMesa }
    let reservasActuales = [];
    let mesasDisponibles = [];
    let idReservaEnEdicion = null;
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

    function esHorarioAperturaValido(hora) {
        const horaNormalizada = normalizarHora(hora);
        let valida = false;
        let i = 0;

        while (i < HORARIOS_APERTURA.length) {
            if (HORARIOS_APERTURA[i] === horaNormalizada) {
                valida = true;
            }
            i = i + 1;
        }

        return valida;
    }

    function poblarSelectHorarios(selectEl, incluirVacio) {
        if (!selectEl) return;
        selectEl.innerHTML = "";

        if (incluirVacio) {
            const optTodos = document.createElement("option");
            optTodos.value = "";
            optTodos.textContent = "Todos los horarios de apertura";
            selectEl.appendChild(optTodos);
        }

        let i = 0;
        while (i < HORARIOS_APERTURA.length) {
            const hora = HORARIOS_APERTURA[i];
            const option = document.createElement("option");
            option.value = hora;
            option.textContent = `${hora} hs`;
            selectEl.appendChild(option);
            i = i + 1;
        }
    }

    // Revisa si ya existe una reserva en la misma mesa, fecha y hora.
    // Si se está editando, ignora la propia reserva mediante idExcluir.
    function hayConflictoReserva(mesaId, fecha, hora, idExcluir) {
        const fechaBuscada = normalizarFecha(fecha);
        const horaBuscada = normalizarHora(hora);
        let conflicto = false;
        let i = 0;

        while (i < reservasActuales.length) {
            const r = reservasActuales[i];
            const esLaMisma = idExcluir !== null && idExcluir !== undefined && Number(r.id) === Number(idExcluir);
            const mismaMesa = Number(r.mesa_id) === Number(mesaId);
            const mismaFecha = normalizarFecha(r.fecha_reserva) === fechaBuscada;
            const mismaHora = normalizarHora(r.hora_reserva) === horaBuscada;

            if (!esLaMisma && mismaMesa && mismaFecha && mismaHora) {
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
        idReservaEnEdicion = null;
        formulario.hidden = true;
        formulario.reset();
        poblarSelectHorarios(inputHora, false);
        if (btnSubmitReserva) {
            btnSubmitReserva.textContent = "Confirmar reserva";
        }
        btnToggleReserva.textContent = "Hacer una reserva";
    }

    function iniciarEdicionReserva(reserva) {
        if (!esReservaPropia(reserva.id)) {
            return;
        }

        idReservaEnEdicion = Number(reserva.id);
        selectMesa.value = String(reserva.mesa_id);
        inputFecha.value = normalizarFecha(reserva.fecha_reserva);
        inputHora.value = normalizarHora(reserva.hora_reserva);
        inputNombre.value = reserva.nombre_cliente || "";
        inputPersonas.value = reserva.cantidad_personas || 1;
        inputTelefono.value = reserva.telefono_contacto || "";
        inputCodigo.value = reserva.codigo_reserva || "";
        inputObservaciones.value = reserva.observaciones_comentarios || "";

        if (btnSubmitReserva) {
            btnSubmitReserva.textContent = "Guardar cambios";
        }
        abrirFormulario();
        formulario.scrollIntoView({ behavior: "smooth", block: "start" });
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

        if (!esHorarioAperturaValido(hora)) {
            estadoDisponibilidad.textContent = "Seleccioná un horario de apertura válido (11:00 a 16:00 o 18:30 a 01:00).";
            return;
        }

        const libres = [];
        let i = 0;

        while (i < mesasDisponibles.length) {
            const mesa = mesasDisponibles[i];
            if (!hayConflictoReserva(mesa.id, fecha, hora, null)) {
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
                if (idReservaEnEdicion !== null && Number(idReservaEnEdicion) === Number(id)) {
                    cerrarFormulario();
                }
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
            const acciones = document.createElement("div");
            acciones.className = "acciones-propias";

            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "reserva-btn-editar";
            btnEditar.textContent = "Editar mi reserva";
            btnEditar.addEventListener("click", function () {
                iniciarEdicionReserva(reserva);
            });

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "reserva-btn-eliminar";
            btnEliminar.textContent = "Cancelar mi reserva";
            btnEliminar.addEventListener("click", function () {
                eliminarReservaPropia(reserva.id);
            });

            acciones.append(btnEditar, btnEliminar);
            card.appendChild(acciones);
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

        if (horaFiltro && !esHorarioAperturaValido(horaFiltro)) {
            estadoDisponibilidad.textContent = "Seleccioná un horario de apertura válido (11:00 a 16:00 o 18:30 a 01:00).";
            return;
        }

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
        if (buscarHora.value && esHorarioAperturaValido(buscarHora.value)) {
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
            if (buscarHora.value && esHorarioAperturaValido(buscarHora.value)) {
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

        if (!esHorarioAperturaValido(horaReserva)) {
            alert("El horario elegido está fuera del horario de apertura del local (11:00 a 16:00 y 18:30 a 01:00).");
            return;
        }

        if (hayConflictoReserva(mesaId, fechaReserva, horaReserva, idReservaEnEdicion)) {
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

        const esEdicion = idReservaEnEdicion !== null;
        const url = esEdicion ? `${API_RESERVAS}/${idReservaEnEdicion}` : API_RESERVAS;
        const metodo = esEdicion ? "PUT" : "POST";

        try {
            const res = await fetch(url, {
                method: metodo,
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }

            if (!esEdicion) {
                const creada = await res.json();
                if (creada && creada.id) {
                    registrarIdPropio(creada.id);
                }
            }

            cerrarFormulario();
            await cargarReservas();
        } catch (err) {
            alert(
                esEdicion
                    ? "No se pudo actualizar la reserva en la base de datos."
                    : "No se pudo guardar la reserva en la base de datos."
            );
        }
    });

    poblarSelectHorarios(buscarHora, true);
    poblarSelectHorarios(inputHora, false);

    cargarMesas().then(function () {
        cargarReservas();
    });
});