document.addEventListener("DOMContentLoaded", function () {
    const API_BASE_URL =
        window.location.port === "8080" || window.location.port === ""
            ? "/api"
            : "http://localhost:3000/api";
    const API_URL = `${API_BASE_URL}/comidas`;
    const CARPETA_IMAGENES = "imagenes";
    const IMAGEN_RESPALDO = `${CARPETA_IMAGENES}/backup.jpg`;
    const contenedor = document.getElementById("menu-secciones");

    const SECCIONES = [
        { clave: "entradas", titulo: "Entradas" },
        { clave: "principales", titulo: "Platos principales" },
        { clave: "postres", titulo: "Postres" },
        { clave: "bebidas", titulo: "Bebidas" }
    ];

    function resolverRutaImagen(url) {
        if (!url || typeof url !== "string") {
            return IMAGEN_RESPALDO;
        }
        const limpia = url.trim();
        if (!limpia) {
            return IMAGEN_RESPALDO;
        }
        if (
            limpia.startsWith("http://localhost:3000/images/") ||
            limpia.startsWith("http://localhost/images/") ||
            limpia.startsWith("https://localhost/images/")
        ) {
            const nombreArchivo = limpia.split("/").pop();
            return nombreArchivo ? `${CARPETA_IMAGENES}/${nombreArchivo}` : IMAGEN_RESPALDO;
        }
        if (limpia.startsWith("/images/")) {
            const nombreArchivo = limpia.split("/").pop();
            return nombreArchivo ? `${CARPETA_IMAGENES}/${nombreArchivo}` : IMAGEN_RESPALDO;
        }
        if (
            limpia.startsWith("http://") ||
            limpia.startsWith("https://") ||
            limpia.startsWith("/") ||
            limpia.startsWith(`${CARPETA_IMAGENES}/`) ||
            limpia.startsWith(`./${CARPETA_IMAGENES}/`)
        ) {
            return limpia;
        }
        return `${CARPETA_IMAGENES}/${limpia}`;
    }

    function normalizarCategoria(cat) {
        const valor = String(cat || "").trim().toLowerCase();
        let categoriaNormalizada = "principales";

        if (valor.startsWith("entrada")) {
            categoriaNormalizada = "entradas";
        } else if (valor.startsWith("plato principal") || valor.startsWith("platos principales")) {
            categoriaNormalizada = "principales";
        } else if (valor.startsWith("postre")) {
            categoriaNormalizada = "postres";
        } else if (valor.startsWith("bebida")) {
            categoriaNormalizada = "bebidas";
        }

        return categoriaNormalizada;
    }

    function crearBloqueReceta(plato) {
        const tieneReceta = Boolean(
            plato.receta_id ||
            plato.receta_ingredientes ||
            plato.receta_pasos_elaboracion ||
            plato.receta_tiempo_preparacion
        );

        const wrapper = document.createElement("div");
        wrapper.className = "menu-card-receta-wrap";

        const btnToggle = document.createElement("button");
        btnToggle.type = "button";
        btnToggle.className = "menu-receta-btn";
        btnToggle.textContent = tieneReceta ? "Ver receta" : "Sin receta cargada";
        btnToggle.setAttribute("aria-expanded", "false");

        const panel = document.createElement("div");
        panel.className = "menu-card-receta";
        panel.hidden = true;

        if (!tieneReceta) {
            const vacio = document.createElement("p");
            vacio.className = "menu-receta-vacia";
            vacio.textContent = "Este plato aún no tiene una receta asociada.";
            panel.appendChild(vacio);
        } else {
            const metaReceta = [];
            if (plato.receta_tiempo_preparacion) {
                metaReceta.push(`Prep.: ${plato.receta_tiempo_preparacion} min`);
            }
            if (plato.receta_cantidad_porciones) {
                metaReceta.push(`Rinde: ${plato.receta_cantidad_porciones}`);
            }
            if (plato.receta_autor_nombre) {
                metaReceta.push(`Autor: ${plato.receta_autor_nombre}`);
            }

            if (metaReceta.length > 0) {
                const pMeta = document.createElement("p");
                pMeta.className = "menu-receta-meta";
                pMeta.textContent = metaReceta.join(" · ");
                panel.appendChild(pMeta);
            }

            if (plato.receta_ingredientes) {
                const pIng = document.createElement("p");
                pIng.className = "menu-receta-linea";
                const strongIng = document.createElement("strong");
                strongIng.textContent = "Ingredientes: ";
                pIng.append(strongIng, document.createTextNode(plato.receta_ingredientes));
                panel.appendChild(pIng);
            }

            if (plato.receta_pasos_elaboracion) {
                const pPasos = document.createElement("p");
                pPasos.className = "menu-receta-linea";
                const strongPasos = document.createElement("strong");
                strongPasos.textContent = "Preparación: ";
                pPasos.append(strongPasos, document.createTextNode(plato.receta_pasos_elaboracion));
                panel.appendChild(pPasos);
            }
        }

        btnToggle.addEventListener("click", function () {
            const seAbre = panel.hidden;
            panel.hidden = !seAbre;
            btnToggle.setAttribute("aria-expanded", String(seAbre));
            btnToggle.textContent = seAbre
                ? "Ocultar receta"
                : (tieneReceta ? "Ver receta" : "Sin receta cargada");
        });

        wrapper.append(btnToggle, panel);
        return wrapper;
    }

    function crearTarjeta(plato) {
        const card = document.createElement("article");
        card.className = "menu-card";

        const img = document.createElement("img");
        img.src = resolverRutaImagen(plato.imagen_url_comida || plato.imagen_url);
        img.alt = plato.nombre;
        img.loading = "lazy";
        img.addEventListener("error", function () {
            if (img.src.endsWith(`/${IMAGEN_RESPALDO}`)) return;
            img.src = IMAGEN_RESPALDO;
        });

        const nombre = document.createElement("h3");
        nombre.className = "menu-card-nombre";
        nombre.textContent = plato.nombre;

        const desc = document.createElement("p");
        desc.className = "menu-card-desc";
        desc.textContent = plato.descripcion || "";

        const meta = document.createElement("div");
        meta.className = "menu-card-meta";

        const precioFormateado = Number(plato.precio).toLocaleString("es-AR", {
            style: "currency",
            currency: "ARS",
            maximumFractionDigits: 0
        });

        const precioEl = document.createElement("span");
        precioEl.className = "menu-meta-precio";
        precioEl.textContent = precioFormateado;

        const porcionesEl = document.createElement("span");
        porcionesEl.className = "menu-meta-porciones";
        porcionesEl.textContent = plato.plato_para ? `Para ${plato.plato_para}` : "";

        const esperaEl = document.createElement("span");
        esperaEl.className = "menu-meta-espera";
        esperaEl.textContent = plato.tiempo_espera ? `${plato.tiempo_espera} min` : "";

        meta.append(precioEl, porcionesEl, esperaEl);
        const bloqueReceta = crearBloqueReceta(plato);
        card.append(img, nombre, desc, meta, bloqueReceta);
        return card;
    }

    function renderizarPorSecciones(platos) {
        contenedor.innerHTML = "";

        const grupos = {
            entradas: [],
            principales: [],
            postres: [],
            bebidas: []
        };

        let i = 0;
        while (i < platos.length) {
            const plato = platos[i];
            if (plato.disponible !== false) {
                const clave = normalizarCategoria(plato.categoria);
                grupos[clave].push(plato);
            }
            i = i + 1;
        }

        let j = 0;
        while (j < SECCIONES.length) {
            const sec = SECCIONES[j];
            const items = grupos[sec.clave];

            if (items && items.length > 0) {
                const bloque = document.createElement("section");
                bloque.className = "menu-categoria-bloque";

                const h2 = document.createElement("h2");
                h2.className = "menu-categoria-titulo";
                h2.textContent = sec.titulo;

                const grid = document.createElement("div");
                grid.className = "menu-grid";

                let k = 0;
                while (k < items.length) {
                    grid.appendChild(crearTarjeta(items[k]));
                    k = k + 1;
                }

                bloque.append(h2, grid);
                contenedor.appendChild(bloque);
            }

            j = j + 1;
        }
    }

    async function cargarMenu() {
        contenedor.innerHTML = "";
        const p = document.createElement("p");
        p.textContent = "Cargando menú...";
        contenedor.appendChild(p);

        try {
            const res = await fetch(API_URL);
            if (!res.ok) {
                throw new Error(`HTTP ${res.status}`);
            }
            const data = await res.json();
            const platos = Array.isArray(data) ? data : (Array.isArray(data.menu) ? data.menu : []);
            renderizarPorSecciones(platos);
        } catch (err) {
            contenedor.innerHTML = "";
            const errMsg = document.createElement("p");
            errMsg.textContent = "No se pudo cargar el menú desde el servidor.";
            contenedor.appendChild(errMsg);
        }
    }

    cargarMenu();
});