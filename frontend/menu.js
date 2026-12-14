document.addEventListener("DOMContentLoaded", function () {
    // URL del endpoint de comidas y carpeta local donde están las imágenes
    const API_URL = "http://localhost:3000/api/comidas";
    const CARPETA_IMAGENES = "imagenes";
    const IMAGEN_RESPALDO = `${CARPETA_IMAGENES}/backup.jpg`;
    const contenedor = document.getElementById("menu-secciones");

    // Define el orden en que aparecerán las categorías en pantalla y su título visible
    const SECCIONES = [
        { clave: "entradas", titulo: "Entradas" },
        { clave: "principales", titulo: "Platos principales" },
        { clave: "postres", titulo: "Postres" },
        { clave: "bebidas", titulo: "Bebidas" }
    ];

    // Normaliza la ruta de la imagen: si el backend manda URLs locales de /images/
    // (con o sin puerto :3000), extrae el nombre de archivo y apunta a "imagenes/";
    // si solo manda el nombre, le antepone "imagenes/"; si ya viene con protocolo,
    // barra inicial o prefijo "imagenes/", la conserva tal cual. Si está vacía o no es
    // texto, devuelve backup.jpg.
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

    // Traduce distintos textos que pueda traer la categoría desde la base de datos
    // a una de las cuatro claves internas; cualquier valor distinto cae en "principales"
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

    // Crea la tarjeta HTML completa para un plato (imagen, nombre, descripción y fila de datos)
    function crearTarjeta(plato) {
        const card = document.createElement("article");
        card.className = "menu-card";

        const img = document.createElement("img");
        img.src = resolverRutaImagen(plato.imagen_url_comida);
        img.alt = plato.nombre;
        // Carga diferida para no pedir todas las imágenes de golpe al abrir la página
        img.loading = "lazy";
        // Si la ruta apunta a un archivo inexistente o roto, cae a backup.jpg
        img.addEventListener("error", function () {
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

        // Formatea el precio como moneda de Argentina (ARS) sin decimales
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

    // Primero descarta platos con disponible === false y los reparte en arrays por categoría;
    // luego recorre SECCIONES en orden y solo renderiza las categorías que tengan platos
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

    // Pide los platos al backend mostrando un aviso de carga; si la respuesta no es OK
    // o falla la conexión, muestra un mensaje de error en lugar de romper la vista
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