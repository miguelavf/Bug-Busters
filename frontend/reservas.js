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

    // Referencias al botón, formulario y campos para crear una nueva reserva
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

    // Caché en memoria de reservas cargadas, mesas habilitadas y diccionario { [idMesa]: objetoMesa }
    let reservasActuales = [];
    let mesasDisponibles = [];
    const infoMesas = {};

    // Recupera el array de IDs de reservas propias desde localStorage; si no existe,
    // el JSON está dañado o no es un arreglo, retorna [] sin romper la ejecución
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

    // Serializa y guarda en localStorage la lista completa de IDs propios
    function guardarIdsPropios(ids) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    }

    // Recorre los IDs guardados comparando numéricamente para saber si esta reserva
    // fue creada desde este navegador y habilitarle el botón de cancelar/eliminar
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

    // Registra un nuevo ID de reserva propia en localStorage evitando duplicados
    function registrarIdPropio(id) {
        const ids = obtenerIdsPropios();
        if (!esReservaPropia(id)) {
            ids.push(Number(id));
            guardarIdsPropios(ids);
        }
    }

    // Arma un nuevo arreglo excluyendo el ID eliminado y actualiza localStorage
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

    // Normaliza fechas ("YYYY-MM-DD" o timestamps ISO) a los primeros 10 caracteres "YYYY-MM-DD"
    function normalizarFecha(valor) {
        return String(valor || "").slice(0, 10);
    }

    // Normaliza horas ("HH:MM" o "HH:MM:SS") a los primeros 5 caracteres "HH:MM"
    function normalizarHora(valor) {
        return String(valor || "").slice(0, 5);
    }

    // Verifica que la hora normalizada figure exactamente dentro de HORARIOS_APERTURA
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

    // Llena un <select> exclusivamente con las horas de apertura del local; si incluirVacio
    // es true (buscador), agrega primero una opción vacía para filtrar solo por fecha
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

    // Revisa si ya existe una reserva cargada para la misma mesa, fecha y hora exacta
    // para evitar dobles reservas en el mismo turno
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

    // Oculta el formulario, limpia los campos y repuebla #hora-reserva con los horarios válidos
    function cerrarFormulario() {
        formulario.hidden = true;
        formulario.reset();
        poblarSelectHorarios(inputHora, false);
        btnToggleReserva.textContent = "Hacer una reserva";
    }

    // Consulta /api/mesas, guarda todas las mesas en infoMesas por ID y rellena #mesa-select
    // únicamente con las que estén en servicio (en_servicio !== false)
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

    // Calcula qué mesas en servicio no tienen conflicto en la fecha y hora elegidas
    // y actualiza el texto informativo debajo del buscador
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

    // Verifica que el ID pertenezca a este navegador antes de enviar DELETE a /api/reservas/:id,
    // limpia localStorage y recarga tanto las reservas como el estado de disponibilidad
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

    // Construye la tarjeta visual de cada reserva con datos de mesa, fecha, hora,
    // contacto, observaciones y botón de cancelar solo si la reserva es propia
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

    // Dibuja el listado de reservas recibido o un mensaje cuando está vacío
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

    // Aplica los filtros de fecha y hora de apertura sobre reservasActuales; si ambos
    // están vacíos, deja pasar todas las reservas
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

    // Solicita todas las reservas a /api/reservas y refresca el listado con los filtros activos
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

    // Sincroniza fecha y horario de apertura (si es válido) hacia el formulario de alta y filtra
    btnBuscar.addEventListener("click", function () {
        if (buscarFecha.value) {
            inputFecha.value = buscarFecha.value;
        }
        if (buscarHora.value && esHorarioAperturaValido(buscarHora.value)) {
            inputHora.value = buscarHora.value;
        }
        filtrarReservas();
    });

    // Limpia los filtros de búsqueda y vuelve a mostrar todas las reservas cargadas
    btnLimpiar.addEventListener("click", function () {
        buscarFecha.value = "";
        buscarHora.value = "";
        estadoDisponibilidad.textContent = "";
        renderizarReservas(reservasActuales);
    });

    // Abre el formulario precargando fecha/hora desde el buscador si el formulario aún no tenía valor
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

    // Valida horario de apertura y ausencia de conflicto antes de enviar el POST a /api/reservas;
    // si se crea bien, guarda el ID como propio y recarga el listado
    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const mesaId = Number(selectMesa.value);
        const fechaReserva = inputFecha.value;
        const horaReserva = inputHora.value;

        if (!esHorarioAperturaValido(horaReserva)) {
            alert("El horario elegido está fuera del horario de apertura del local (11:00 a 16:00 y 18:30 a 01:00).");
            return;
        }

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

    // Inicializa ambos selectores de horario solo con franjas de apertura al cargar la página
    poblarSelectHorarios(buscarHora, true);
    poblarSelectHorarios(inputHora, false);

    // Carga primero las mesas para tener infoMesas listo al renderizar las tarjetas de reservas
    cargarMesas().then(function () {
        cargarReservas();
    });
});
