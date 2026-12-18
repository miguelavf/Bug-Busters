document.addEventListener("DOMContentLoaded", function () {
    // Endpoints del backend y clave de localStorage para recordar qué reseñas se crearon acá
    const API_RESENIAS = "http://localhost:3000/api/resenias";
    const API_MENU = "http://localhost:3000/api/menu";
    const STORAGE_KEY = "el_cuervo_resenias_propias";

    const listaContenedor = document.getElementById("resenias-lista");
    const btnToggleForm = document.getElementById("btn-toggle-form");
    const btnCancelarForm = document.getElementById("btn-cancelar-form");
    const formulario = document.getElementById("form-resenia");
    const btnSubmitResenia = formulario.querySelector('button[type="submit"]');
    const selectMenu = document.getElementById("menu-select");
    const inputNombre = document.getElementById("nombre-cliente");
    const inputCalificacion = document.getElementById("calificacion");
    const inputFecha = document.getElementById("fecha");
    const inputComentario = document.getElementById("comentario");
    const checkRecomendada = document.getElementById("recomendada");

    // Diccionario { [idPlato]: nombrePlato } para mostrar el nombre del plato en cada tarjeta
    const nombresPlatos = {};
    let idReseniaEnEdicion = null;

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

    function esReseniaPropia(id) {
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
        if (!esReseniaPropia(id)) {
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

    function establecerFechaHoy() {
        const hoy = new Date();
        const anio = hoy.getFullYear();
        const mes = String(hoy.getMonth() + 1).padStart(2, "0");
        const dia = String(hoy.getDate()).padStart(2, "0");
        inputFecha.value = `${anio}-${mes}-${dia}`;
    }

    function normalizarFechaInput(valor) {
        return String(valor || "").slice(0, 10);
    }

    function formatearFecha(valor) {
        if (!valor) {
            return "";
        }
        const soloFecha = String(valor).slice(0, 10);
        const partes = soloFecha.split("-");
        if (partes.length === 3 && partes[0].length === 4) {
            return `${partes[2]}/${partes[1]}/${partes[0]}`;
        }
        return soloFecha;
    }

    function abrirFormulario() {
        formulario.hidden = false;
        btnToggleForm.textContent = "Ocultar formulario";
    }

    function cerrarFormulario() {
        idReseniaEnEdicion = null;
        formulario.hidden = true;
        formulario.reset();
        checkRecomendada.checked = true;
        establecerFechaHoy();
        if (btnSubmitResenia) {
            btnSubmitResenia.textContent = "Guardar reseña";
        }
        btnToggleForm.textContent = "Escribir reseña";
    }

    function iniciarEdicionResenia(resenia) {
        if (!esReseniaPropia(resenia.id)) {
            return;
        }

        idReseniaEnEdicion = Number(resenia.id);
        selectMenu.value = String(resenia.menu_id);
        inputNombre.value = resenia.nombre_cliente || "";
        inputCalificacion.value = resenia.calificacion || 10;
        const fechaRaw = resenia.fecha || resenia.fecha_creacion || resenia.created_at || "";
        if (fechaRaw) {
            inputFecha.value = normalizarFechaInput(fechaRaw);
        } else {
            establecerFechaHoy();
        }
        inputComentario.value = resenia.comentario || "";
        checkRecomendada.checked = Boolean(resenia.recomendada);

        if (btnSubmitResenia) {
            btnSubmitResenia.textContent = "Guardar cambios";
        }
        abrirFormulario();
        formulario.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    async function cargarOpcionesMenu() {
        selectMenu.innerHTML = "";
        try {
            const res = await fetch(API_MENU);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            const platos = Array.isArray(data) ? data : (Array.isArray(data.menu) ? data.menu : []);
            let i = 0;

            while (i < platos.length) {
                const plato = platos[i];
                nombresPlatos[plato.id] = plato.nombre;

                const option = document.createElement("option");
                option.value = plato.id;
                option.textContent = plato.nombre;
                selectMenu.appendChild(option);

                i = i + 1;
            }
        } catch (err) {
            const optionError = document.createElement("option");
            optionError.value = "";
            optionError.textContent = "No se pudieron cargar los platos";
            selectMenu.appendChild(optionError);
        }
    }

    async function eliminarReseniaPropia(id) {
        if (esReseniaPropia(id)) {
            try {
                const res = await fetch(`${API_RESENIAS}/${id}`, {
                    method: "DELETE"
                });
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                quitarIdPropio(id);
                if (idReseniaEnEdicion !== null && Number(idReseniaEnEdicion) === Number(id)) {
                    cerrarFormulario();
                }
                await cargarResenias();
            } catch (err) {
                alert("No se pudo eliminar la reseña de la base de datos.");
            }
        }
    }

    function crearTarjetaResenia(resenia) {
        const card = document.createElement("article");
        card.className = "resenia-card";

        const header = document.createElement("div");
        header.className = "resenia-header";

        const cliente = document.createElement("h3");
        cliente.className = "resenia-cliente";
        cliente.textContent = resenia.nombre_cliente || "Cliente";

        const puntaje = document.createElement("span");
        puntaje.className = "resenia-calificacion";
        puntaje.textContent = `${resenia.calificacion}/10`;

        header.append(cliente, puntaje);

        const detalle = document.createElement("p");
        detalle.className = "resenia-meta";
        const nombrePlato = nombresPlatos[resenia.menu_id] || `Plato #${resenia.menu_id}`;
        const textoRecomienda = resenia.recomendada ? "Recomendada" : "No recomendada";
        const fechaRaw = resenia.fecha || resenia.fecha_creacion || resenia.created_at || "";
        const fechaLimpia = formatearFecha(fechaRaw);
        detalle.textContent = fechaLimpia
            ? `${nombrePlato} · ${fechaLimpia} · ${textoRecomienda}`
            : `${nombrePlato} · ${textoRecomienda}`;

        const comentario = document.createElement("p");
        comentario.className = "resenia-comentario";
        comentario.textContent = resenia.comentario || "";

        card.append(header, detalle, comentario);

        if (esReseniaPropia(resenia.id)) {
            const acciones = document.createElement("div");
            acciones.className = "acciones-propias";

            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "resenia-btn-editar";
            btnEditar.textContent = "Editar mi reseña";
            btnEditar.addEventListener("click", function () {
                iniciarEdicionResenia(resenia);
            });

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "resenia-btn-eliminar";
            btnEliminar.textContent = "Eliminar mi reseña";
            btnEliminar.addEventListener("click", function () {
                eliminarReseniaPropia(resenia.id);
            });

            acciones.append(btnEditar, btnEliminar);
            card.appendChild(acciones);
        }

        return card;
    }

    function renderizarResenias(resenias) {
        listaContenedor.innerHTML = "";

        if (!Array.isArray(resenias) || resenias.length === 0) {
            const vacio = document.createElement("p");
            vacio.textContent = "Todavía no hay reseñas cargadas.";
            listaContenedor.appendChild(vacio);
        } else {
            let i = 0;
            while (i < resenias.length) {
                listaContenedor.appendChild(crearTarjetaResenia(resenias[i]));
                i = i + 1;
            }
        }
    }

    async function cargarResenias() {
        listaContenedor.innerHTML = "";
        const cargando = document.createElement("p");
        cargando.textContent = "Cargando reseñas...";
        listaContenedor.appendChild(cargando);

        try {
            const res = await fetch(API_RESENIAS);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            const resenias = Array.isArray(data)
                ? data
                : (Array.isArray(data.resenias) ? data.resenias : (Array.isArray(data.data) ? data.data : []));
            renderizarResenias(resenias);
        } catch (err) {
            listaContenedor.innerHTML = "";
            const errorMsg = document.createElement("p");
            errorMsg.textContent = "No se pudieron cargar las reseñas desde el servidor.";
            listaContenedor.appendChild(errorMsg);
        }
    }

    btnToggleForm.addEventListener("click", function () {
        if (formulario.hidden) {
            abrirFormulario();
        } else {
            cerrarFormulario();
        }
    });

    btnCancelarForm.addEventListener("click", function () {
        cerrarFormulario();
    });

    formulario.addEventListener("submit", async function (evento) {
        evento.preventDefault();

        const payload = {
            menu_id: Number(selectMenu.value),
            nombre_cliente: inputNombre.value.trim(),
            calificacion: Number(inputCalificacion.value),
            comentario: inputComentario.value.trim() || null,
            fecha: inputFecha.value,
            recomendada: checkRecomendada.checked
        };

        const esEdicion = idReseniaEnEdicion !== null;
        const url = esEdicion ? `${API_RESENIAS}/${idReseniaEnEdicion}` : API_RESENIAS;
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
            await cargarResenias();
        } catch (err) {
            alert(
                esEdicion
                    ? "No se pudo actualizar la reseña en la base de datos."
                    : "No se pudo guardar la reseña en la base de datos."
            );
        }
    });

    establecerFechaHoy();
    cargarOpcionesMenu().then(function () {
        cargarResenias();
    });
});