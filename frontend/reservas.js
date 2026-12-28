document.addEventListener("DOMContentLoaded", function () {
    // Endpoints de reservas y mesas del backend y clave de localStorage para marcar reservas creadas acá
    const API_BASE_URL =
    window.location.port === "8080" || window.location.port === ""
        ? "/api"
        : "http://localhost:3000/api";
    const API_RESERVAS = `${API_BASE_URL}/reservas`;
    const API_MESAS = `${API_BASE_URL}/mesas`;
    const STORAGE_KEY = "el_cuervo_reservas_propias";

    // Franjas de apertura del local según el footer: 11:00 a 16:00 y 18:30 a 01:00 cada 30 minutos
    const HORARIOS_APERTURA = [
        "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
        "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00", "23:30",
        "00:00", "00:30"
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
    const avisoCodigoReserva = document.getElementById("aviso-codigo-reserva");
    const formulario = document.getElementById("form-reserva");
    const btnSubmitReserva = formulario.querySelector('button[type="submit"]');
    const selectMesa = document.getElementById("mesa-select");
    const inputFecha = document.getElementById("fecha-reserva");
    const inputHora = document.getElementById("hora-reserva");
    const inputNombre = document.getElementById("nombre-cliente");
    const inputPersonas = document.getElementById("cantidad-personas");
    const inputTelefono = document.getElementById("telefono-contacto");
    const inputCodigo = document.getElementById("codigo-reserva");
    const btnToggleCodigo = document.getElementById("btn-toggle-codigo");
    const btnRegenerarCodigo = document.getElementById("btn-regenerar-codigo");
    const inputObservaciones = document.getElementById("observaciones-reserva");
    const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$/;
    const REGEX_CODIGO = /^[A-Za-z0-9-]+$/;

    const listaContenedor = document.getElementById("reservas-lista");

    const listaValidacion = document.createElement("ul");
    listaValidacion.className = "lista-validacion";
    formulario.appendChild(listaValidacion);

    const errorServidor = document.createElement("p");
    errorServidor.className = "mensaje-error-form";
    formulario.appendChild(errorServidor);

    // Caché en memoria de reservas cargadas, mesas habilitadas y diccionario { [idMesa]: objetoMesa }
    let reservasActuales = [];
    let mesasDisponibles = [];
    let idReservaEnEdicion = null;
    const infoMesas = {};

    function generarCodigoAleatorio(longitud = 10) {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let codigo = "";
        for (let i = 0; i < longitud; i++) {
            const idx = Math.floor(Math.random() * chars.length);
            codigo += chars[idx];
        }
        return codigo;
    }

    function setVisibilidadCodigoFormulario(visible) {
        if (!inputCodigo || !btnToggleCodigo) return;
        inputCodigo.type = visible ? "text" : "password";
        btnToggleCodigo.textContent = visible ? "Ocultar" : "Mostrar";
    }

    function mostrarAvisoCodigo(codigo) {
        if (!avisoCodigoReserva || !codigo) return;
        avisoCodigoReserva.innerHTML = "";

        const p = document.createElement("p");
        p.textContent = "Reserva confirmada. Guardá este código para acceder en el local:";

        const fila = document.createElement("div");
        fila.className = "fila-acciones";

        const input = document.createElement("input");
        input.type = "text";
        input.readOnly = true;
        input.value = codigo;

        const btnCerrar = document.createElement("button");
        btnCerrar.type = "button";
        btnCerrar.className = "btn-outline";
        btnCerrar.textContent = "Entendido";
        btnCerrar.addEventListener("click", function () {
            avisoCodigoReserva.hidden = true;
            avisoCodigoReserva.innerHTML = "";
        });

        fila.append(input, btnCerrar);
        avisoCodigoReserva.append(p, fila);
        avisoCodigoReserva.hidden = false;
    }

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
        return obtenerIdsPropios().some((item) => Number(item) === Number(id));
    }

    function registrarIdPropio(id) {
        const ids = obtenerIdsPropios();
        if (!esReservaPropia(id)) {
            ids.push(Number(id));
            guardarIdsPropios(ids);
        }
    }

    function quitarIdPropio(id) {
        const nuevosIds = obtenerIdsPropios()
            .map(Number)
            .filter((item) => item !== Number(id));
        guardarIdsPropios(nuevosIds);
    }

    function normalizarFecha(valor) {
        return String(valor || "").slice(0, 10);
    }

    function normalizarHora(valor) {
        return String(valor || "").slice(0, 5);
    }

    function obtenerAhoraArgentina() {
        return new Date(
            new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" })
        );
    }

    function obtenerFechaHoyISO() {
        const hoyAR = obtenerAhoraArgentina();
        const anio = hoyAR.getFullYear();
        const mes = String(hoyAR.getMonth() + 1).padStart(2, "0");
        const dia = String(hoyAR.getDate()).padStart(2, "0");
        return `${anio}-${mes}-${dia}`;
    }

    function esHorarioPasadoHoy(fechaStr, horaStr) {
        if (normalizarFecha(fechaStr) !== obtenerFechaHoyISO()) return false;
        const ahoraAR = obtenerAhoraArgentina();
        const partes = normalizarHora(horaStr).split(":");
        const hh = Number(partes[0]);
        const mm = Number(partes[1]);
        const minTurno = hh === 0 ? 24 * 60 + mm : hh * 60 + mm;
        const minAhora = ahoraAR.getHours() === 0
            ? 24 * 60 + ahoraAR.getMinutes()
            : ahoraAR.getHours() * 60 + ahoraAR.getMinutes();
        return minTurno < minAhora;
    }

    function formatearFecha(valor) {
        const soloFecha = normalizarFecha(valor);
        const partes = soloFecha.split("-");
        if (partes.length === 3 && partes[0].length === 4) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
        return soloFecha;
    }

    function esHorarioAperturaValido(hora) {
        return HORARIOS_APERTURA.includes(normalizarHora(hora));
    }

    function poblarSelectHorarios(selectEl, esBuscador, fechaSeleccionada = "") {
        if (!selectEl) return;
        const valorPrevio = selectEl.value;
        selectEl.innerHTML = "";

        const optDefault = document.createElement("option");
        optDefault.value = "";
        optDefault.textContent = esBuscador
            ? "Todos los horarios disponibles para hacer una reserva..."
            : "Seleccionar hora...";
        optDefault.disabled = true;
        optDefault.selected = true;
        selectEl.appendChild(optDefault);

        for (const hora of HORARIOS_APERTURA) {
            const yaPaso = Boolean(fechaSeleccionada && esHorarioPasadoHoy(fechaSeleccionada, hora));
            const option = document.createElement("option");
            option.value = hora;
            option.textContent = yaPaso ? `${hora} hs (pasado)` : `${hora} hs`;
            option.disabled = yaPaso;
            selectEl.appendChild(option);
        }

        // Mantiene la hora elegida solo si sigue disponible para la nueva fecha
        if (valorPrevio && (!fechaSeleccionada || !esHorarioPasadoHoy(fechaSeleccionada, valorPrevio))) {
            selectEl.value = valorPrevio;
        }
    }

    function hayConflictoReserva(mesaId, fecha, hora, idExcluir) {
        const fechaBuscada = normalizarFecha(fecha);
        const horaBuscada = normalizarHora(hora);
        return reservasActuales.some((r) => {
            const esLaMisma = idExcluir !== null && idExcluir !== undefined && Number(r.id) === Number(idExcluir);
            return (
                !esLaMisma &&
                Number(r.mesa_id) === Number(mesaId) &&
                normalizarFecha(r.fecha_reserva) === fechaBuscada &&
                normalizarHora(r.hora_reserva) === horaBuscada
            );
        });
    }

    function codigoYaExiste(codigo, idExcluir) {
        const buscado = String(codigo || "").trim().toLowerCase();
        if (!buscado) return false;
        return reservasActuales.some((r) => {
            const esLaMisma = idExcluir !== null && idExcluir !== undefined && Number(r.id) === Number(idExcluir);
            return !esLaMisma && String(r.codigo_reserva || "").trim().toLowerCase() === buscado;
        });
    }

    function aplicarEstadoCampo(elemento, esValido) {
        if (!elemento) return;
        elemento.classList.remove("input-ok", "input-error");
        elemento.classList.add(esValido ? "input-ok" : "input-error");
    }

    function limpiarEstilosValidacion() {
        const campos = [
            selectMesa, inputFecha, inputHora, inputNombre,
            inputPersonas, inputTelefono, inputCodigo, inputObservaciones
        ];
        for (let i = 0; i < campos.length; i++) {
            if (campos[i]) {
                campos[i].classList.remove("input-ok", "input-error");
            }
        }
        listaValidacion.innerHTML = "";
        errorServidor.textContent = "";
    }

    function actualizarMaxPersonas() {
        const mesaObj = infoMesas[Number(selectMesa.value)];
        const maxPermitido = mesaObj && mesaObj.capacidad ? Number(mesaObj.capacidad) : 15;
        inputPersonas.min = "1";
        inputPersonas.max = String(maxPermitido);
    }

    function validarFormularioReserva(mostrarLista = true) {
        actualizarMaxPersonas();
        const resultados = [];
        let todoOk = true;

        const mesaId = Number(selectMesa.value);
        const mesaObj = infoMesas[mesaId];
        let mesaOk = Boolean(mesaId && mesaObj && mesaObj.en_servicio !== false);
        let msgMesa = mesaOk
            ? `Mesa: Mesa ${mesaObj.numero} (${mesaObj.sector}, cap. ${mesaObj.capacidad}).`
            : "Mesa: Debe seleccionar una mesa habilitada.";

        const hoyISO = obtenerFechaHoyISO();
        const fechaVal = normalizarFecha(inputFecha.value);
        const fechaOk = /^\d{4}-\d{2}-\d{2}$/.test(fechaVal) &&
            fechaVal >= hoyISO &&
            fechaVal <= "2027-12-31";
        aplicarEstadoCampo(inputFecha, fechaOk);
        resultados.push({
            ok: fechaOk,
            texto: fechaOk
                ? "Fecha: Válida (desde hoy hasta 31/12/2027)."
                : `Fecha: Obligatoria, debe ser desde hoy (${formatearFecha(hoyISO)}) hasta 31/12/2027.`
        });
        if (!fechaOk) todoOk = false;

        const horaVal = normalizarHora(inputHora.value);
        const horarioValido = esHorarioAperturaValido(horaVal);
        const horarioPasado = horarioValido && fechaOk && esHorarioPasadoHoy(fechaVal, horaVal);
        const horaOk = horarioValido && !horarioPasado;
        aplicarEstadoCampo(inputHora, horaOk);
        resultados.push({
            ok: horaOk,
            texto: horaOk
                ? `Hora: ${horaVal} hs (dentro del horario de atención).`
                : horarioPasado
                    ? "Hora: Ese horario de hoy ya pasó (hora Argentina)."
                    : "Hora: Debe estar entre 11:00–15:30 hs o 18:30–00:30 hs."
        });
        if (!horaOk) todoOk = false;

        if (mesaOk && fechaOk && horaOk && hayConflictoReserva(mesaId, fechaVal, horaVal, idReservaEnEdicion)) {
            mesaOk = false;
            msgMesa = `Mesa: La Mesa ${mesaObj.numero} ya está reservada el ${fechaVal} a las ${horaVal} hs.`;
        }
        aplicarEstadoCampo(selectMesa, mesaOk);
        resultados.unshift({ ok: mesaOk, texto: msgMesa });
        if (!mesaOk) todoOk = false;

        const nombreVal = inputNombre.value.trim();
        const nombreOk = nombreVal.length >= 3 &&
            nombreVal.length <= 50 &&
            REGEX_NOMBRE.test(nombreVal);
        aplicarEstadoCampo(inputNombre, nombreOk);
        resultados.push({
            ok: nombreOk,
            texto: nombreOk
                ? "Nombre y apellido: Válido."
                : "Nombre y apellido: Entre 3 y 50 letras, solo letras y espacios simples (sin números ni símbolos)."
        });
        if (!nombreOk) todoOk = false;

        const personasRaw = inputPersonas.value.trim();
        const personasNum = Number(personasRaw);
        const maxPermitido = mesaObj && mesaObj.capacidad ? Number(mesaObj.capacidad) : 15;
        const personasOk = personasRaw !== "" &&
            Number.isInteger(personasNum) &&
            personasNum >= 1 &&
            personasNum <= maxPermitido;
        const msgPersonas = personasOk
            ? `Cantidad de personas: Válida (${personasNum}).`
            : mesaObj
                ? `Cantidad de personas: Debe ser un número entero entre 1 y ${maxPermitido} (capacidad de la Mesa ${mesaObj.numero}).`
                : "Cantidad de personas: Debe ser un número entero entre 1 y la capacidad de la mesa elegida.";
        aplicarEstadoCampo(inputPersonas, personasOk);
        resultados.push({ ok: personasOk, texto: msgPersonas });
        if (!personasOk) todoOk = false;

        const telVal = inputTelefono.value.trim();
        const telNum = Number(telVal);
        const telOk = /^\d{8,15}$/.test(telVal) &&
            telNum >= 10000000 &&
            telNum <= 999999999999999;
        aplicarEstadoCampo(inputTelefono, telOk);
        resultados.push({
            ok: telOk,
            texto: telOk
                ? "Teléfono: Válido."
                : "Teléfono: Debe tener entre 8 y 15 dígitos numéricos (sin espacios ni guiones)."
        });
        if (!telOk) todoOk = false;

        const codigoVal = inputCodigo.value.trim();
        let codigoOk = codigoVal.length >= 4 &&
            codigoVal.length <= 100 &&
            REGEX_CODIGO.test(codigoVal);
        let msgCodigo = "Código de reserva: Generado automáticamente (mínimo 4 caracteres).";

        if (codigoOk && codigoYaExiste(codigoVal, idReservaEnEdicion)) {
            codigoOk = false;
            msgCodigo = "Código de reserva: Ya existe una reserva con ese código; regeneralo.";
        } else if (codigoOk) {
            msgCodigo = "Código de reserva: Asignado y disponible.";
        }
        aplicarEstadoCampo(inputCodigo, codigoOk);
        resultados.push({ ok: codigoOk, texto: msgCodigo });
        if (!codigoOk) todoOk = false;

        const obsVal = inputObservaciones.value.trim();
        const obsOk = obsVal.length === 0 || obsVal.length >= 3;
        aplicarEstadoCampo(inputObservaciones, obsOk);
        resultados.push({
            ok: obsOk,
            texto: obsOk
                ? (obsVal.length === 0 ? "Observaciones: Opcional (vacío permitido)." : "Observaciones: Válidas.")
                : "Observaciones: Si se completa, debe tener al menos 3 caracteres."
        });
        if (!obsOk) todoOk = false;

        if (mostrarLista) {
            listaValidacion.innerHTML = "";
            for (let i = 0; i < resultados.length; i++) {
                const li = document.createElement("li");
                li.className = resultados[i].ok ? "item-ok" : "item-error";
                li.textContent = `${resultados[i].ok ? "✓" : "✗"} ${resultados[i].texto}`;
                listaValidacion.appendChild(li);
            }
        }

        return todoOk;
    }

    function abrirFormulario(esNuevaReserva = true) {
        formulario.hidden = false;
        btnToggleReserva.textContent = "Ocultar formulario";
        if (esNuevaReserva && !inputCodigo.value.trim()) {
            inputCodigo.value = generarCodigoAleatorio(10);
        }
        if (btnRegenerarCodigo) {
            btnRegenerarCodigo.style.display = esNuevaReserva ? "inline-block" : "none";
        }
        setVisibilidadCodigoFormulario(esNuevaReserva);
        validarFormularioReserva(true);
    }

    function cerrarFormulario() {
        idReservaEnEdicion = null;
        formulario.hidden = true;
        formulario.reset();
        inputFecha.min = obtenerFechaHoyISO();
        inputFecha.max = "2027-12-31";
        selectMesa.value = "";
        actualizarMaxPersonas();
        poblarSelectHorarios(inputHora, false);
        inputHora.value = "";
        inputCodigo.value = "";
        setVisibilidadCodigoFormulario(false);
        limpiarEstilosValidacion();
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
        poblarSelectHorarios(inputHora, false, inputFecha.value);
        inputHora.value = normalizarHora(reserva.hora_reserva);
        inputNombre.value = reserva.nombre_cliente || "";
        inputPersonas.value = reserva.cantidad_personas || 1;
        inputTelefono.value = reserva.telefono_contacto || "";
        inputCodigo.value = reserva.codigo_reserva || "";
        inputObservaciones.value = reserva.observaciones_comentarios || "";

        if (btnSubmitReserva) {
            btnSubmitReserva.textContent = "Guardar cambios";
        }
        abrirFormulario(false);
        formulario.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function cargarMesas() {
        selectMesa.innerHTML = "";
        mesasDisponibles = [];

        const optionDefault = document.createElement("option");
        optionDefault.value = "";
        optionDefault.textContent = "Seleccionar mesa...";
        optionDefault.disabled = true;
        optionDefault.selected = true;
        selectMesa.appendChild(optionDefault);

        try {
            const res = await fetch(API_MESAS);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const mesas = await res.json();

            for (const mesa of mesas) {
                infoMesas[mesa.id] = mesa;

                if (mesa.en_servicio !== false) {
                    mesasDisponibles.push(mesa);
                    const option = document.createElement("option");
                    option.value = mesa.id;
                    option.textContent = `Mesa ${mesa.numero} (${mesa.sector}, cap. ${mesa.capacidad})`;
                    selectMesa.appendChild(option);
                }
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

        const libres = mesasDisponibles
          .filter((mesa) => !hayConflictoReserva(mesa.id, fecha, hora, null))
          .map((mesa) => `Mesa ${mesa.numero}`);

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
                errorServidor.textContent = "No se pudo eliminar la reserva de la base de datos.";
            }
        }
    }

    function crearTarjetaReserva(reserva) {
        const card = document.createElement("article");
        card.className = "tarjeta-borde";

        const mesa = infoMesas[reserva.mesa_id];
        const textoMesa = mesa ? `Mesa ${mesa.numero} (${mesa.sector})` : "Mesa no disponible";

        const titulo = document.createElement("h3");
        titulo.textContent = `${reserva.nombre_cliente} · ${textoMesa}`;

        const meta = document.createElement("p");
        meta.textContent = `Fecha: ${normalizarFecha(reserva.fecha_reserva)} · Hora: ${normalizarHora(reserva.hora_reserva)} · Personas: ${reserva.cantidad_personas} · Código: `;

        const codigoInput = document.createElement("input");
        codigoInput.type = "password";
        codigoInput.readOnly = true;
        codigoInput.value = reserva.codigo_reserva || "";
        codigoInput.setAttribute("aria-label", "Código de reserva oculto");
        meta.appendChild(codigoInput);

        const contacto = document.createElement("p");
        contacto.textContent = `Tel: ${reserva.telefono_contacto}`;

        const obs = document.createElement("p");
        obs.textContent = reserva.observaciones_comentarios || "";

        card.append(titulo, meta, contacto, obs);

        if (esReservaPropia(reserva.id)) {
            const acciones = document.createElement("div");
            acciones.className = "fila-acciones";

            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "btn-azul";
            btnEditar.textContent = "Editar mi reserva";
            btnEditar.addEventListener("click", function () {
                iniciarEdicionReserva(reserva);
            });

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "btn-rojo";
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
            for (const reserva of lista) {
                listaContenedor.appendChild(crearTarjetaReserva(reserva));
            }
        }
    }

    function filtrarReservas() {
        const fechaFiltro = buscarFecha.value;
        const horaFiltro = buscarHora.value;

        if (fechaFiltro && (normalizarFecha(fechaFiltro) < obtenerFechaHoyISO() || normalizarFecha(fechaFiltro) > "2027-12-31")) {
            estadoDisponibilidad.textContent = `Seleccioná una fecha entre hoy (${formatearFecha(obtenerFechaHoyISO())}) y 31/12/2027.`;
            return;
        }

        if (horaFiltro && !esHorarioAperturaValido(horaFiltro)) {
            estadoDisponibilidad.textContent = "Seleccioná un horario de apertura válido (11:00 a 16:00 o 18:30 a 01:00).";
            return;
        }

        const filtradas = reservasActuales.filter((r) => {
          const coincideFecha = !fechaFiltro || normalizarFecha(r.fecha_reserva) === normalizarFecha(fechaFiltro);
          const coincideHora = !horaFiltro || normalizarHora(r.hora_reserva) === normalizarHora(horaFiltro);
          return coincideFecha && coincideHora;
      });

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

    btnToggleCodigo?.addEventListener("click", function () {
        const estaVisible = inputCodigo.type === "text";
        setVisibilidadCodigoFormulario(!estaVisible);
    });

    btnRegenerarCodigo?.addEventListener("click", function () {
        let nuevo = generarCodigoAleatorio(10);
        while (codigoYaExiste(nuevo, idReservaEnEdicion)) {
            nuevo = generarCodigoAleatorio(10);
        }
        inputCodigo.value = nuevo;
        setVisibilidadCodigoFormulario(true);
        validarFormularioReserva(true);
    });

    function limitarSoloNumeros(input, maxDigitos) {
    if (!input) return;
    input.addEventListener("input", () => {
        const soloDigitos = input.value.replace(/\D/g, "");
        input.value = soloDigitos.slice(0, maxDigitos);
    });
}

    limitarSoloNumeros(inputPersonas, 2);
    limitarSoloNumeros(inputTelefono, 15);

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

    bloquearTeclasNoNumericas(inputPersonas, false);

    const camposEnTiempoReal = [
        selectMesa, inputFecha, inputHora, inputNombre,
        inputPersonas, inputTelefono, inputCodigo, inputObservaciones
    ];
    for (let i = 0; i < camposEnTiempoReal.length; i++) {
        const campo = camposEnTiempoReal[i];
        campo.addEventListener("input", function () {
            validarFormularioReserva(true);
        });
        campo.addEventListener("change", function () {
            validarFormularioReserva(true);
        });
    }

    buscarFecha.addEventListener("change", function () {
        poblarSelectHorarios(buscarHora, true, buscarFecha.value);
    });

    inputFecha.addEventListener("change", function () {
        poblarSelectHorarios(inputHora, false, inputFecha.value);
        validarFormularioReserva(true);
    });

    btnBuscar.addEventListener("click", function () {
        if (buscarFecha.value) {
            inputFecha.value = buscarFecha.value;
            poblarSelectHorarios(inputHora, false, inputFecha.value);
        }
        if (buscarHora.value && esHorarioAperturaValido(buscarHora.value)) {
            inputHora.value = buscarHora.value;
        }
        filtrarReservas();
        if (!formulario.hidden) {
            validarFormularioReserva(true);
        }
    });

    btnLimpiar.addEventListener("click", function () {
        buscarFecha.value = "";
        poblarSelectHorarios(buscarHora, true, "");
        estadoDisponibilidad.textContent = "";
        renderizarReservas(reservasActuales);
    });

    btnToggleReserva.addEventListener("click", function () {
        if (formulario.hidden) {
            if (buscarFecha.value && !inputFecha.value) {
                inputFecha.value = buscarFecha.value;
                poblarSelectHorarios(inputHora, false, inputFecha.value);
            }
            if (buscarHora.value && esHorarioAperturaValido(buscarHora.value)) {
                inputHora.value = buscarHora.value;
            }
            abrirFormulario(true);
        } else {
            cerrarFormulario();
        }
    });

    btnCancelarReserva.addEventListener("click", function () {
        cerrarFormulario();
    });

    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        if (!validarFormularioReserva(true)) {
            const primerInvalido = formulario.querySelector(".input-error");
            if (primerInvalido) {
                primerInvalido.focus();
            }
            return;
        }

        const payload = {
            mesa_id: Number(selectMesa.value),
            codigo_reserva: inputCodigo.value.trim(),
            nombre_cliente: inputNombre.value.trim(),
            cantidad_personas: Number(inputPersonas.value),
            fecha_reserva: normalizarFecha(inputFecha.value),
            hora_reserva: normalizarHora(inputHora.value),
            telefono_contacto: Number(inputTelefono.value.trim()),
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
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP ${res.status}`);
            }

            const respuestaData = await res.json().catch(() => ({}));
            if (!esEdicion) {
                if (respuestaData && respuestaData.id) {
                    registrarIdPropio(respuestaData.id);
                }
                mostrarAvisoCodigo(respuestaData.codigo_reserva || payload.codigo_reserva);
            }

            cerrarFormulario();
            await cargarReservas();
        } catch (err) {
            errorServidor.textContent = err.message || (esEdicion
                ? "No se pudo actualizar la reserva en la base de datos."
                : "No se pudo guardar la reserva en la base de datos.");
        }
    });

    const hoyISO = obtenerFechaHoyISO();
    inputFecha.min = hoyISO;
    inputFecha.max = "2027-12-31";
    buscarFecha.min = hoyISO;
    buscarFecha.max = "2027-12-31";
    
    poblarSelectHorarios(buscarHora, true, buscarFecha.value);
    poblarSelectHorarios(inputHora, false, inputFecha.value);

    cargarMesas().then(function () {
        cargarReservas();
    });
});