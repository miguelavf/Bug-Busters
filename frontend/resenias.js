document.addEventListener("DOMContentLoaded", function () {
    // Endpoints del backend y clave de localStorage para recordar qué reseñas se crearon acá
    const API_BASE_URL =
    window.location.port === "8080" || window.location.port === ""
        ? "/api"
        : "http://localhost:3000/api";
    const API_RESENIAS = `${API_BASE_URL}/resenias`;
    const API_MENU = `${API_BASE_URL}/menu`;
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
    const REGEX_NOMBRE = /^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$/;
    const checkRecomendada = document.getElementById("recomendada");
    const labelRecomendada = checkRecomendada ? checkRecomendada.closest("label") : null;

    const listaValidacion = document.createElement("ul");
    listaValidacion.className = "lista-validacion";
    formulario.appendChild(listaValidacion);

    const errorServidor = document.createElement("p");
    errorServidor.className = "mensaje-error-form";
    formulario.appendChild(errorServidor);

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
        return obtenerIdsPropios().some((item) => Number(item) === Number(id));
    }

    function registrarIdPropio(id) {
        const ids = obtenerIdsPropios();
        if (!esReseniaPropia(id)) {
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

    function obtenerFechaHoyISO() {
        const hoy = new Date();
        const anio = hoy.getFullYear();
        const mes = String(hoy.getMonth() + 1).padStart(2, "0");
        const dia = String(hoy.getDate()).padStart(2, "0");
        return `${anio}-${mes}-${dia}`;
    }

    function configurarRangoFecha() {
        const hoyISO = obtenerFechaHoyISO();
        inputFecha.max = hoyISO;
        inputFecha.min = "2020-01-01";
        inputFecha.value = "";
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

    function aplicarEstadoCampo(elemento, esValido) {
        if (!elemento) return;
        elemento.classList.remove("input-ok", "input-error");
        elemento.classList.add(esValido ? "input-ok" : "input-error");
    }

    function limpiarEstilosValidacion() {
        const campos = [selectMenu, inputNombre, inputCalificacion, inputFecha, inputComentario, labelRecomendada];
        for (let i = 0; i < campos.length; i++) {
            if (campos[i]) {
                campos[i].classList.remove("input-ok", "input-error");
            }
        }
        listaValidacion.innerHTML = "";
        errorServidor.textContent = "";
    }

    function validarFormularioResenia(mostrarLista = true) {
        const resultados = [];
        let todoOk = true;

        const menuId = Number(selectMenu.value);
        const menuOk = Boolean(menuId && nombresPlatos[menuId]);
        aplicarEstadoCampo(selectMenu, menuOk);
        resultados.push({
            ok: menuOk,
            texto: menuOk
                ? `Plato / Ítem: ${nombresPlatos[menuId]}.`
                : "Plato / Ítem: Debe seleccionar un plato válido del menú."
        });
        if (!menuOk) todoOk = false;

        const nombreVal = inputNombre.value.trim();
        const nombreOk = nombreVal.length >= 3 &&
            nombreVal.length <= 50 &&
            REGEX_NOMBRE.test(nombreVal);
        aplicarEstadoCampo(inputNombre, nombreOk);
        resultados.push({
            ok: nombreOk,
            texto: nombreOk
                ? "Nombre: Válido."
                : "Nombre: Entre 3 y 50 letras, solo letras y espacios simples (sin números ni símbolos)."
        });
        if (!nombreOk) todoOk = false;

        const calRaw = inputCalificacion.value.trim();
        const calNum = Number(calRaw);
        const calOk = calRaw !== "" &&
            Number.isInteger(calNum) &&
            calNum >= 1 &&
            calNum <= 10;
        aplicarEstadoCampo(inputCalificacion, calOk);
        resultados.push({
            ok: calOk,
            texto: calOk
                ? `Calificación: Válida (${calNum}/10).`
                : "Calificación: Debe ser un número entero entre 1 y 10."
        });
        if (!calOk) todoOk = false;

        const hoyISO = obtenerFechaHoyISO();
        const fechaVal = normalizarFechaInput(inputFecha.value);
        const fechaOk = /^\d{4}-\d{2}-\d{2}$/.test(fechaVal) &&
            fechaVal >= "2020-01-01" &&
            fechaVal <= hoyISO;
        aplicarEstadoCampo(inputFecha, fechaOk);
        resultados.push({
            ok: fechaOk,
            texto: fechaOk
                ? "Fecha: Válida (no futura, desde 01/01/2020 hasta hoy)."
                : `Fecha: Obligatoria, debe estar entre 01/01/2020 y hoy (${formatearFecha(hoyISO)}).`
        });
        if (!fechaOk) todoOk = false;

        const comVal = inputComentario.value.trim();
        const comOk = comVal.length === 0 || comVal.length >= 3;
        aplicarEstadoCampo(inputComentario, comOk);
        resultados.push({
            ok: comOk,
            texto: comOk
                ? (comVal.length === 0 ? "Comentario: Opcional (vacío permitido)." : "Comentario: Válido.")
                : "Comentario: Si se escribe un comentario, debe tener al menos 3 caracteres."
        });
        if (!comOk) todoOk = false;

        const recomendadaChecked = checkRecomendada.checked;
        let recOk = false;
        let msgRec = "";

        if (!calOk) {
            recOk = false;
            msgRec = "Recomendada: Ingresá primero una calificación válida (6 a 10 = Recomendada, 1 a 5 = No recomendada).";
        } else if (calNum >= 6 && recomendadaChecked) {
            recOk = true;
            msgRec = "Recomendada: Coherente con calificación >= 6 (Recomendada).";
        } else if (calNum <= 5 && !recomendadaChecked) {
            recOk = true;
            msgRec = "Recomendada: Coherente con calificación <= 5 (No recomendada).";
        } else {
            recOk = false;
            msgRec = calNum >= 6
                ? "Recomendada: Con calificación 6 o más debe estar marcada como Recomendada."
                : "Recomendada: Con calificación 5 o menos no puede estar marcada como Recomendada.";
        }

        if (labelRecomendada) {
            labelRecomendada.style.padding = "6px 10px";
            labelRecomendada.style.borderRadius = "6px";
            aplicarEstadoCampo(labelRecomendada, recOk);
        }
        resultados.push({ ok: recOk, texto: msgRec });
        if (!recOk) todoOk = false;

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

    function abrirFormulario() {
        formulario.hidden = false;
        btnToggleForm.textContent = "Ocultar formulario";
        validarFormularioResenia(true);
    }

    function cerrarFormulario() {
        idReseniaEnEdicion = null;
        formulario.hidden = true;
        formulario.reset();
        selectMenu.value = "";
        checkRecomendada.checked = true;
        configurarRangoFecha();
        limpiarEstilosValidacion();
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
            configurarRangoFecha();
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

        const optionDefault = document.createElement("option");
        optionDefault.value = "";
        optionDefault.textContent = "Seleccionar plato...";
        optionDefault.disabled = true;
        optionDefault.selected = true;
        selectMenu.appendChild(optionDefault);

        try {
            const res = await fetch(API_MENU);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            const platos = Array.isArray(data) ? data : (Array.isArray(data.menu) ? data.menu : []);
            for (const plato of platos) {
                nombresPlatos[plato.id] = plato.nombre;

                const option = document.createElement("option");
                option.value = plato.id;
                option.textContent = plato.nombre;
                selectMenu.appendChild(option);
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
                errorServidor.textContent = "No se pudo eliminar la reseña de la base de datos.";
            }
        }
    }

    function crearTarjetaResenia(resenia) {
        const card = document.createElement("article");
        card.className = "tarjeta-borde";

        const header = document.createElement("div");
        header.className = "fila-acciones";

        const cliente = document.createElement("h3");
        cliente.textContent = resenia.nombre_cliente || "Cliente";

        const puntaje = document.createElement("span");
        puntaje.textContent = `${resenia.calificacion}/10`;

        header.append(cliente, puntaje);

        const detalle = document.createElement("p");
        const nombrePlato = nombresPlatos[resenia.menu_id] || "Plato no disponible";
        const textoRecomienda = resenia.recomendada ? "Recomendada" : "No recomendada";
        const fechaRaw = resenia.fecha || resenia.fecha_creacion || resenia.created_at || "";
        const fechaLimpia = formatearFecha(fechaRaw);
        detalle.textContent = fechaLimpia
            ? `${nombrePlato} · ${fechaLimpia} · ${textoRecomienda}`
            : `${nombrePlato} · ${textoRecomienda}`;

        const comentario = document.createElement("p");
        comentario.textContent = resenia.comentario || "";

        card.append(header, detalle, comentario);

        if (esReseniaPropia(resenia.id)) {
            // Agrupa Editar (azul) y Eliminar (rojo) en una fila reutilizable
            const acciones = document.createElement("div");
            acciones.className = "fila-acciones";

            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "btn-azul";
            btnEditar.textContent = "Editar mi reseña";
            btnEditar.addEventListener("click", function () {
                iniciarEdicionResenia(resenia);
            });

            const btnEliminar = document.createElement("button");
            btnEliminar.type = "button";
            btnEliminar.className = "btn-rojo";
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
            for (const resenia of resenias) {
                listaContenedor.appendChild(crearTarjetaResenia(resenia));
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

    inputCalificacion.addEventListener("input", function () {
    const soloDigitos = inputCalificacion.value.replace(/\D/g, "");
    inputCalificacion.value = soloDigitos.slice(0, 2);
    const nota = Number(inputCalificacion.value);
    if (inputCalificacion.value.trim() !== "" && Number.isInteger(nota) && nota >= 1 && nota <= 10) {
        checkRecomendada.checked = nota >= 6;
    }
    validarFormularioResenia(true);
    });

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

    bloquearTeclasNoNumericas(inputCalificacion, false);

    const camposEnTiempoReal = [selectMenu, inputNombre, inputFecha, inputComentario, checkRecomendada];
    for (let i = 0; i < camposEnTiempoReal.length; i++) {
        const campo = camposEnTiempoReal[i];
        campo.addEventListener("input", function () {
            validarFormularioResenia(true);
        });
        campo.addEventListener("change", function () {
            validarFormularioResenia(true);
        });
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

        if (!validarFormularioResenia(true)) {
            const primerInvalido = formulario.querySelector(".input-error");
            if (primerInvalido) {
                primerInvalido.focus();
            }
            return;
        }

        const payload = {
            menu_id: Number(selectMenu.value),
            nombre_cliente: inputNombre.value.trim(),
            calificacion: Number(inputCalificacion.value),
            comentario: inputComentario.value.trim() || null,
            fecha: normalizarFechaInput(inputFecha.value),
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
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP ${res.status}`);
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
            errorServidor.textContent = err.message || (esEdicion
                ? "No se pudo actualizar la reseña en la base de datos."
                : "No se pudo guardar la reseña en la base de datos.");
        }
    });

    configurarRangoFecha();
    cargarOpcionesMenu().then(function () {
        cargarResenias();
    });
});