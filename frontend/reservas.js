document.addEventListener("DOMContentLoaded", () => {
    // Dirección base de nuestro backend REST (mismo puerto 3000 que usa menu.js)
    const API_BASE = "http://localhost:3000/api";

    const mesasContenedor = document.getElementById("mesas-lista");
    const reservasContenedor = document.getElementById("reservas-lista");
    const form = document.getElementById("reserva-form");
    const formTitulo = document.getElementById("reserva-form-titulo");
    const selectMesa = document.getElementById("reserva-mesa");
    const inputCliente = document.getElementById("reserva-cliente");
    const inputPersonas = document.getElementById("reserva-personas");
    const inputTelefono = document.getElementById("reserva-telefono");
    const inputFecha = document.getElementById("reserva-fecha");
    const inputHora = document.getElementById("reserva-hora");
    const inputObservaciones = document.getElementById("reserva-observaciones");
    const btnGuardar = document.getElementById("reserva-btn-guardar");
    const btnCancelar = document.getElementById("reserva-btn-cancelar");
    const estadoMsg = document.getElementById("reserva-estado");
    const inputFiltroCodigo = document.getElementById("filtro-codigo");
    const btnBuscarCodigo = document.getElementById("btn-buscar-codigo");
    const btnLimpiarFiltro = document.getElementById("btn-limpiar-filtro");

    // Si editandoId es null -> creamos con POST. Si tiene ID -> modificamos con PATCH.
    let editandoId = null;

    function mostrarMensaje(texto, esError = false) {
        estadoMsg.textContent = texto;
        estadoMsg.className = `estado-mensaje ${esError ? "error" : "ok"}`;
    }

    function limpiarModoEdicion() {
        editandoId = null;
        form.reset();
        inputPersonas.value = 2;
        formTitulo.textContent = "Nueva reserva";
        btnGuardar.textContent = "Confirmar reserva";
        btnCancelar.hidden = true;
    }

    // 1. Pide las mesas a PostgreSQL (GET /api/mesas) para mostrarlas y llenar el selector del formulario
    async function cargarMesas() {
        mesasContenedor.innerHTML = "";
        const cargando = document.createElement("p");
        cargando.textContent = "Cargando mesas...";
        mesasContenedor.appendChild(cargando);

        try {
            const res = await fetch(`${API_BASE}/mesas`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const mesas = await res.json();

            mesasContenedor.innerHTML = "";
            selectMesa.innerHTML = "";

            mesas.forEach((mesa) => {
                // Tarjeta visual de la mesa
                const card = document.createElement("article");
                card.className = mesa.es_vip ? "info-card vip" : "info-card";

                const cab = document.createElement("div");
                cab.className = "info-card-cabecera";

                const titulo = document.createElement("h3");
                titulo.className = "info-card-titulo";
                titulo.textContent = `Mesa #${mesa.numero}`;

                const badge = document.createElement("span");
                badge.className = mesa.es_vip || !mesa.en_servicio ? "badge destacado" : "badge";
                badge.textContent = mesa.es_vip ? "VIP" : mesa.estado;

                cab.append(titulo, badge);

                const info = document.createElement("p");
                info.className = "info-card-detalle";
                info.textContent = `Sector: ${mesa.sector} · Capacidad: ${mesa.capacidad} personas`;

                const servicio = document.createElement("p");
                servicio.className = "info-card-detalle";
                servicio.textContent = mesa.en_servicio ? `Estado: ${mesa.estado}` : "Fuera de servicio";

                card.append(cab, info, servicio);

                if (mesa.observaciones) {
                    const obs = document.createElement("p");
                    obs.className = "info-card-detalle";
                    obs.textContent = `Nota: ${mesa.observaciones}`;
                    card.appendChild(obs);
                }

                mesasContenedor.appendChild(card);

                // Solo agregamos al selector de reserva las mesas que están en servicio
                if (mesa.en_servicio) {
                    const opt = document.createElement("option");
                    opt.value = mesa.id;
                    opt.textContent = `Mesa #${mesa.numero} (${mesa.sector} · hasta ${mesa.capacidad} pers.${mesa.es_vip ? " · VIP" : ""})`;
                    selectMesa.appendChild(opt);
                }
            });
        } catch (err) {
            mesasContenedor.innerHTML = "";
            const errP = document.createElement("p");
            errP.textContent = "No se pudieron cargar las mesas desde el servidor.";
            mesasContenedor.appendChild(errP);
        }
    }

    function crearTarjetaReserva(reserva) {
        const card = document.createElement("article");
        card.className = reserva.mesa_es_vip ? "info-card vip" : "info-card";

        const cab = document.createElement("div");
        cab.className = "info-card-cabecera";

        const titulo = document.createElement("h3");
        titulo.className = "info-card-titulo";
        titulo.textContent = reserva.nombre_cliente;

        const badge = document.createElement("span");
        badge.className = "badge";
        badge.textContent = reserva.codigo_reserva;

        cab.append(titulo, badge);

        const fechaLimpia = reserva.fecha_reserva ? String(reserva.fecha_reserva).slice(0, 10) : "";
        const horaLimpia = reserva.hora_reserva ? String(reserva.hora_reserva).slice(0, 5) : "";

        const detalleMesa = document.createElement("p");
        detalleMesa.className = "info-card-detalle";
        detalleMesa.textContent = `Mesa #${reserva.mesa_numero || reserva.mesa_id} (${reserva.mesa_sector || ""}) · ${reserva.cantidad_personas} personas`;

        const detalleFecha = document.createElement("p");
        detalleFecha.className = "info-card-detalle";
        detalleFecha.textContent = `Fecha: ${fechaLimpia} · Hora: ${horaLimpia} hs · Tel: ${reserva.telefono_contacto}`;

        card.append(cab, detalleMesa, detalleFecha);

        if (reserva.observaciones_comentarios) {
            const obs = document.createElement("p");
            obs.className = "info-card-detalle";
            obs.textContent = `Observaciones: ${reserva.observaciones_comentarios}`;
            card.appendChild(obs);
        }

        const acciones = document.createElement("div");
        acciones.className = "info-card-acciones";

        // Botón Modificar: carga la reserva en el formulario para enviar PATCH /api/reservas/:id
        const btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "btn-secundario";
        btnEditar.textContent = "Modificar";
        btnEditar.addEventListener("click", () => {
            editandoId = reserva.id;
            selectMesa.value = String(reserva.mesa_id);
            inputCliente.value = reserva.nombre_cliente;
            inputPersonas.value = reserva.cantidad_personas;
            inputTelefono.value = reserva.telefono_contacto;
            inputFecha.value = fechaLimpia;
            inputHora.value = horaLimpia;
            inputObservaciones.value = reserva.observaciones_comentarios || "";
            formTitulo.textContent = `Modificando reserva ${reserva.codigo_reserva}`;
            btnGuardar.textContent = "Guardar cambios";
            btnCancelar.hidden = false;
            mostrarMensaje("");
            form.scrollIntoView({ behavior: "smooth" });
        });

        // Botón Cancelar reserva: envía DELETE /api/reservas/:id al backend
        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.className = "btn-peligro";
        btnEliminar.textContent = "Eliminar reserva";
        btnEliminar.addEventListener("click", async () => {
            try {
                const res = await fetch(`${API_BASE}/reservas/${reserva.id}`, {
                    method: "DELETE",
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

                mostrarMensaje("Reserva eliminada de la base de datos.");
                if (editandoId === reserva.id) limpiarModoEdicion();
                await cargarReservas();
            } catch (err) {
                mostrarMensaje(`Error al eliminar: ${err.message}`, true);
            }
        });

        acciones.append(btnEditar, btnEliminar);
        card.appendChild(acciones);
        return card;
    }

    // 2. Pide las reservas registradas al backend (GET /api/reservas, con filtro opcional ?codigo=...)
    async function cargarReservas(codigoFiltro = "") {
        reservasContenedor.innerHTML = "";
        const cargando = document.createElement("p");
        cargando.textContent = "Cargando reservas...";
        reservasContenedor.appendChild(cargando);

        const url = codigoFiltro
            ? `${API_BASE}/reservas?codigo=${encodeURIComponent(codigoFiltro)}`
            : `${API_BASE}/reservas`;

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const reservas = await res.json();

            reservasContenedor.innerHTML = "";
            if (reservas.length === 0) {
                const vacio = document.createElement("p");
                vacio.textContent = "No hay reservas registradas con ese criterio.";
                reservasContenedor.appendChild(vacio);
                return;
            }

            reservas.forEach((r) => reservasContenedor.appendChild(crearTarjetaReserva(r)));
        } catch (err) {
            reservasContenedor.innerHTML = "";
            const errP = document.createElement("p");
            errP.textContent = "No se pudieron cargar las reservas desde el servidor.";
            reservasContenedor.appendChild(errP);
        }
    }

    // 3. Envía el formulario para crear (POST) o modificar (PATCH) una reserva en PostgreSQL
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const payload = {
            mesa_id: Number(selectMesa.value),
            nombre_cliente: inputCliente.value.trim(),
            cantidad_personas: Number(inputPersonas.value),
            telefono_contacto: inputTelefono.value.trim(),
            fecha_reserva: inputFecha.value,
            hora_reserva: inputHora.value,
            observaciones_comentarios: inputObservaciones.value.trim() || null,
        };

        const esEdicion = editandoId !== null;
        const url = esEdicion ? `${API_BASE}/reservas/${editandoId}` : `${API_BASE}/reservas`;
        const method = esEdicion ? "PATCH" : "POST";

        try {
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

            mostrarMensaje(
                esEdicion
                    ? "Reserva modificada correctamente."
                    : `Reserva confirmada. Código: ${data.codigo_reserva}`
            );
            limpiarModoEdicion();
            await cargarReservas(inputFiltroCodigo.value.trim());
        } catch (err) {
            mostrarMensaje(`Error al guardar la reserva: ${err.message}`, true);
        }
    });

    btnCancelar.addEventListener("click", () => {
        limpiarModoEdicion();
        mostrarMensaje("");
    });

    btnBuscarCodigo.addEventListener("click", () => {
        cargarReservas(inputFiltroCodigo.value.trim());
    });

    btnLimpiarFiltro.addEventListener("click", () => {
        inputFiltroCodigo.value = "";
        cargarReservas();
    });

    // Carga inicial de mesas y reservas desde la base de datos
    cargarMesas();
    cargarReservas();
});
