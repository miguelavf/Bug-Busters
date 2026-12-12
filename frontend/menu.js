document.addEventListener("DOMContentLoaded", function () {
    const API_URL = "http://localhost:3000/api/comidas";
    const IMAGEN_RESPALDO = "backup.jpg";
    const contenedor = document.getElementById("menu-secciones");

    const SECCIONES = [
        { clave: "entradas", titulo: "Entradas" },
        { clave: "principales", titulo: "Platos principales" },
        { clave: "postres", titulo: "Postres" },
        { clave: "bebidas", titulo: "Bebidas" }
    ];

    function normalizarCategoria(cat) {
        const valor = cat.trim().toLowerCase();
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

    function crearTarjeta(plato) {
        const card = document.createElement("article");
        card.className = "menu-card";

        const img = document.createElement("img");
        img.src = plato.imagen_url_comida || IMAGEN_RESPALDO;
        img.alt = plato.nombre;
        img.loading = "lazy";
        img.addEventListener("error", function () {
            if (img.src.indexOf(IMAGEN_RESPALDO) === -1) {
                img.src = IMAGEN_RESPALDO;
            }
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
        card.append(img, nombre, desc, meta);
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
            const platos = await res.json();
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