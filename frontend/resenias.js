document.addEventListener("DOMContentLoaded", function () {
    // Endpoints del backend y clave de localStorage para recordar qué reseñas se crearon acá
    const API_RESENIAS = "http://localhost:3000/api/resenias";
    const API_MENU = "http://localhost:3000/api/menu";
    const STORAGE_KEY = "el_cuervo_resenias_propias";

    const listaContenedor = document.getElementById("resenias-lista");
    const btnToggleForm = document.getElementById("btn-toggle-form");
    const btnCancelarForm = document.getElementById("btn-cancelar-form");
    const formulario = document.getElementById("form-resenia");
    const selectMenu = document.getElementById("menu-select");
    const inputNombre = document.getElementById("nombre-cliente");
    const inputCalificacion = document.getElementById("calificacion");
    const inputFecha = document.getElementById("fecha");
    const inputComentario = document.getElementById("comentario");
    const checkRecomendada = document.getElementById("recomendada");

    // Diccionario { [idPlato]: nombrePlato } para mostrar el nombre del plato en cada tarjeta
    const nombresPlatos = {};

    // Lee y parsea el array de IDs guardados en localStorage; si el JSON está corrupto
    // o no es un array, devuelve un arreglo vacío sin lanzar error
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

    // Serializa y guarda en localStorage la lista actualizada de IDs propios
    function guardarIdsPropios(ids) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    }

    // Compara numéricamente el ID recibido contra los IDs guardados en este navegador
    // para saber si corresponde mostrar el botón de eliminar en esa reseña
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

    // Agrega un nuevo ID a localStorage evitando duplicados
    function registrarIdPropio(id) {
        const ids = obtenerIdsPropios();
        if (!esReseniaPropia(id)) {
            ids.push(Number(id));
            guardarIdsPropios(ids);
        }
    }

    // Construye un nuevo array sin el ID eliminado y lo persiste en localStorage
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

    // Completa el input type="date" con la fecha local de hoy usando ceros a la izquierda
    // para cumplir con el formato YYYY-MM-DD que espera el campo
    function establecerFechaHoy() {
        const hoy = new Date();
        const anio = hoy.getFullYear();
        const mes = String(hoy.getMonth() + 1).padStart(2, "0");
        const dia = String(hoy.getDate()).padStart(2, "0");
        inputFecha.value = `${anio}-${mes}-${dia}`;
    }

    // Extrae los primeros 10 caracteres (sirve tanto para "YYYY-MM-DD" como para timestamps ISO)
    // y los reordena a "DD/MM/AAAA" si el año está primero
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

    // Oculta el formulario, resetea valores, deja marcada "Recomendada" por defecto
    // y restablece la fecha de hoy
    function cerrarFormulario() {
        formulario.hidden = true;
        formulario.reset();
        checkRecomendada.checked = true;
        establecerFechaHoy();
        btnToggleForm.textContent = "Escribir reseña";
    }

    // Consulta el menú para poblar el <select> de platos y guardar los nombres en nombresPlatos;
    // acepta tanto un array directo como un objeto con propiedad .menu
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

    // Verifica que la reseña sea propia antes de mandar DELETE al servidor; si se borra bien,
    // quita el ID de localStorage y vuelve a pedir la lista actualizada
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
                await cargarResenias();
            } catch (err) {
                alert("No se pudo eliminar la reseña de la base de datos.");
            }
        }
    }

    // Arma la tarjeta visual de una reseña con encabezado, metadatos (plato, fecha y recomendación),
    // comentario y, solo si el ID está registrado como propio, el botón para eliminarla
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
            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "resenia-btn-eliminar";
            btnEliminar.textContent = "Eliminar mi reseña";
            btnEliminar.addEventListener("click", function () {
                eliminarReseniaPropia(resenia.id);
            });
            card.appendChild(btnEliminar);
        }

        return card;
    }

    // Dibuja el listado de reseñas o un mensaje indicando que aún no hay cargadas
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

    // Solicita las reseñas al backend y normaliza el formato por si vienen sueltas
    // o dentro de las claves resenias / data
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

    // Arma el payload tipado, envía la reseña por POST en JSON, registra el ID devuelto
    // como propio si existe y refresca el listado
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

        try {
            const res = await fetch(API_RESENIAS, {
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
            await cargarResenias();
        } catch (err) {
            alert("No se pudo guardar la reseña en la base de datos.");
        }
    });

    // Primero cargamos los platos para tener nombresPlatos poblado antes de pintar las reseñas
    establecerFechaHoy();
    cargarOpcionesMenu().then(function () {
        cargarResenias();
    });
});