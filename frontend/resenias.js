document.addEventListener("DOMContentLoaded", () => {
    // Dirección base de nuestro backend REST (mismo puerto 3000 que usa menu.js)
    const API_BASE = "http://localhost:3000/api";

    const form = document.getElementById("resenia-form");
    const formTitulo = document.getElementById("resenia-form-titulo");
    const selectPlato = document.getElementById("resenia-plato");
    const inputCliente = document.getElementById("resenia-cliente");
    const inputCalificacion = document.getElementById("resenia-calificacion");
    const selectRecomendada = document.getElementById("resenia-recomendada");
    const inputComentario = document.getElementById("resenia-comentario");
    const btnGuardar = document.getElementById("resenia-btn-guardar");
    const btnCancelar = document.getElementById("resenia-btn-cancelar");
    const estadoMsg = document.getElementById("resenia-estado");
    const filtroPlato = document.getElementById("filtro-plato");
    const listaContenedor = document.getElementById("resenias-lista");

    // Si editandoId es null -> estamos creando (POST). Si tiene un número -> estamos modificando (PATCH).
    let editandoId = null;

    function mostrarMensaje(texto, esError = false) {
        estadoMsg.textContent = texto;
        estadoMsg.className = `estado-mensaje ${esError ? "error" : "ok"}`;
    }

    function limpiarModoEdicion() {
        editandoId = null;
        form.reset();
        inputCalificacion.value = 10;
        formTitulo.textContent = "Dejar una reseña";
        btnGuardar.textContent = "Publicar reseña";
        btnCancelar.hidden = true;
    }

    // 1. Pide los platos del menú al backend (GET /api/comidas) para llenar los <select>
    async function cargarPlatos() {
        try {
            const res = await fetch(`${API_BASE}/comidas`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const platos = await res.json();

            selectPlato.innerHTML = "";
            filtroPlato.innerHTML = '<option value="">Todos los platos</option>';

            platos.forEach((plato) => {
                const optForm = document.createElement("option");
                optForm.value = plato.id;
                optForm.textContent = plato.nombre;
                selectPlato.appendChild(optForm);

                const optFiltro = document.createElement("option");
                optFiltro.value = plato.id;
                optFiltro.textContent = plato.nombre;
                filtroPlato.appendChild(optFiltro);
            });
        } catch (err) {
            mostrarMensaje("No se pudieron cargar los platos desde el servidor.", true);
        }
    }

    // 2. Construye visualmente cada tarjeta de reseña usando textContent (evita problemas de seguridad XSS)
    function crearTarjetaResenia(resenia) {
        const card = document.createElement("article");
        card.className = "info-card";

        const cabecera = document.createElement("div");
        cabecera.className = "info-card-cabecera";

        const titulo = document.createElement("h3");
        titulo.className = "info-card-titulo";
        titulo.textContent = resenia.plato_nombre || `Plato #${resenia.menu_id}`;

        const badge = document.createElement("span");
        badge.className = resenia.recomendada ? "badge" : "badge destacado";
        badge.textContent = resenia.recomendada ? `★ ${resenia.calificacion}/10 · Recomendado` : `${resenia.calificacion}/10 · No recomendado`;

        cabecera.append(titulo, badge);

        const autor = document.createElement("p");
        autor.className = "info-card-detalle";
        const fechaTexto = resenia.fecha ? String(resenia.fecha).slice(0, 10) : "";
        autor.textContent = `Cliente: ${resenia.nombre_cliente} · Fecha: ${fechaTexto}`;

        const comentario = document.createElement("p");
        comentario.className = "info-card-detalle";
        comentario.textContent = resenia.comentario || "(Sin comentario)";

        const acciones = document.createElement("div");
        acciones.className = "info-card-acciones";

        // Botón Modificar: carga los datos en el formulario para enviar un PATCH /api/resenias/:id
        const btnEditar = document.createElement("button");
        btnEditar.type = "button";
        btnEditar.className = "btn-secundario";
        btnEditar.textContent = "Editar";
        btnEditar.addEventListener("click", () => {
            editandoId = resenia.id;
            selectPlato.value = String(resenia.menu_id);
            inputCliente.value = resenia.nombre_cliente;
            inputCalificacion.value = resenia.calificacion;
            selectRecomendada.value = String(resenia.recomendada);
            inputComentario.value = resenia.comentario || "";
            formTitulo.textContent = `Editando reseña #${resenia.id}`;
            btnGuardar.textContent = "Guardar cambios";
            btnCancelar.hidden = false;
            mostrarMensaje("");
            window.scrollTo({ top: 0, behavior: "smooth" });
        });

        // Botón Eliminar: envía DELETE /api/resenias/:id al backend para borrarlo de PostgreSQL
        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.className = "btn-peligro";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.addEventListener("click", async () => {
            try {
                const res = await fetch(`${API_BASE}/resenias/${resenia.id}`, {
                    method: "DELETE",
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

                mostrarMensaje("Reseña eliminada de la base de datos.");
                if (editandoId === resenia.id) limpiarModoEdicion();
                await cargarResenias();
            } catch (err) {
                mostrarMensaje(`Error al eliminar: ${err.message}`, true);
            }
        });

        acciones.append(btnEditar, btnEliminar);
        card.append(cabecera, autor, comentario, acciones);
        return card;
    }

    // 3. Pide las reseñas al backend (GET /api/resenias, con filtro opcional por query string)
    async function cargarResenias() {
        listaContenedor.innerHTML = "";
        const cargando = document.createElement("p");
        cargando.textContent = "Cargando reseñas...";
        listaContenedor.appendChild(cargando);

        const menuId = filtroPlato.value;
        const url = menuId ? `${API_BASE}/resenias?menu_id=${encodeURIComponent(menuId)}` : `${API_BASE}/resenias`;

        try {
            const res = await fetch(url);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const resenias = await res.json();

            listaContenedor.innerHTML = "";
            if (resenias.length === 0) {
                const vacio = document.createElement("p");
                vacio.textContent = "No hay reseñas para mostrar.";
                listaContenedor.appendChild(vacio);
                return;
            }

            resenias.forEach((r) => listaContenedor.appendChild(crearTarjetaResenia(r)));
        } catch (err) {
            listaContenedor.innerHTML = "";
            const errorP = document.createElement("p");
            errorP.textContent = "No se pudieron cargar las reseñas desde el servidor.";
            listaContenedor.appendChild(errorP);
        }
    }

    // 4. Envía el formulario para crear (POST) o modificar (PATCH) una reseña en la base de datos
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const payload = {
            menu_id: Number(selectPlato.value),
            nombre_cliente: inputCliente.value.trim(),
            calificacion: Number(inputCalificacion.value),
            recomendada: selectRecomendada.value === "true",
            comentario: inputComentario.value.trim() || null,
        };

        const esEdicion = editandoId !== null;
        const url = esEdicion ? `${API_BASE}/resenias/${editandoId}` : `${API_BASE}/resenias`;
        const method = esEdicion ? "PATCH" : "POST";

        try {
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

            mostrarMensaje(esEdicion ? "Reseña modificada correctamente." : "Reseña publicada correctamente.");
            limpiarModoEdicion();
            await cargarResenias();
        } catch (err) {
            mostrarMensaje(`Error al guardar la reseña: ${err.message}`, true);
        }
    });

    btnCancelar.addEventListener("click", () => {
        limpiarModoEdicion();
        mostrarMensaje("");
    });

    filtroPlato.addEventListener("change", cargarResenias);

    // Carga inicial de platos y reseñas desde PostgreSQL
    cargarPlatos().then(cargarResenias);
});
