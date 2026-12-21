const API_BASE_URL =
    window.location.port === "8080" || window.location.port === ""
        ? "/api"
        : "http://localhost:3000/api";

function obtenerRecetaPlato(plato) {
    const origen =
        plato.receta && typeof plato.receta === "object"
            ? plato.receta
            : Array.isArray(plato.recetas) && plato.recetas.length > 0
                ? plato.recetas[0]
                : null;

    if (origen) {
        return {
            id: origen.id ?? plato.receta_id ?? null,
            tiempo: origen.tiempo_preparacion ?? plato.receta_tiempo_preparacion ?? "",
            porciones: origen.cantidad_porciones ?? plato.receta_cantidad_porciones ?? "",
            autor: origen.autor_nombre ?? plato.receta_autor_nombre ?? "",
            ingredientes: origen.ingredientes ?? plato.receta_ingredientes ?? "",
            pasos: origen.pasos_elaboracion ?? plato.receta_pasos_elaboracion ?? "",
        };
    }

    return {
        id: plato.receta_id ?? null,
        tiempo: plato.receta_tiempo_preparacion ?? "",
        porciones: plato.receta_cantidad_porciones ?? "",
        autor: plato.receta_autor_nombre ?? "",
        ingredientes: plato.receta_ingredientes ?? "",
        pasos: plato.receta_pasos_elaboracion ?? "",
    };
}

function crearBloqueReceta(plato) {
    const contenedor = document.createElement("div");
    contenedor.className = "menu-card-receta";

    const titulo = document.createElement("p");
    titulo.className = "menu-receta-titulo";
    titulo.textContent = "Receta:";
    contenedor.appendChild(titulo);

    const receta = obtenerRecetaPlato(plato);
    const tieneReceta = Boolean(receta.id || receta.ingredientes || receta.pasos);

    if (!tieneReceta) {
        const vacio = document.createElement("p");
        vacio.className = "menu-receta-vacia";
        vacio.textContent = "Receta no cargada por el momento.";
        contenedor.appendChild(vacio);
        return contenedor;
    }

    const partesMeta = [];
    if (receta.tiempo) partesMeta.push(`Prep: ${receta.tiempo}`);
    if (receta.porciones) partesMeta.push(`Porciones: ${receta.porciones}`);
    if (receta.autor) partesMeta.push(`Autor: ${receta.autor}`);

    if (partesMeta.length) {
        const meta = document.createElement("p");
        meta.className = "menu-receta-linea";
        meta.textContent = partesMeta.join(" · ");
        contenedor.appendChild(meta);
    }

    if (receta.ingredientes) {
        const ingredientes = document.createElement("p");
        ingredientes.className = "menu-receta-linea";
        ingredientes.textContent = `Ingredientes: ${receta.ingredientes}`;
        contenedor.appendChild(ingredientes);
    }

    if (receta.pasos) {
        const pasos = document.createElement("p");
        pasos.className = "menu-receta-linea";
        pasos.textContent = `Elaboración: ${receta.pasos}`;
        contenedor.appendChild(pasos);
    }

    return contenedor;
}

function resolverUrlImagen(plato) {
    const raw = plato.imagen_url_comida || plato.imagen_url || "";
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    return raw.startsWith("/") ? raw : `/${raw}`;
}

function crearCartaPlato(plato) {
    const carta = document.createElement("article");
    carta.className = "menu-card";

    const srcImagen = resolverUrlImagen(plato);
    const img = document.createElement("img");
    img.alt = plato.nombre || "Plato del menú";
    if (srcImagen) {
        img.src = srcImagen;
    }
    img.addEventListener("error", () => {
        console.error("Error cargando imagen de plato:", { plato: plato.nombre, src: img.src });
        img.dataset.error = "true";
    });
    carta.appendChild(img);

    const titulo = document.createElement("h3");
    titulo.className = "menu-card-nombre";
    titulo.textContent = plato.nombre || "Plato";

    const descripcion = document.createElement("p");
    descripcion.className = "menu-card-desc";
    descripcion.textContent = plato.descripcion || "";

    const receta = crearBloqueReceta(plato);

    const meta = document.createElement("div");
    meta.className = "menu-card-meta";

    const precio = document.createElement("span");
    precio.className = "menu-meta-precio";
    const monto = Number(plato.precio);
    precio.textContent = Number.isFinite(monto)
        ? `$${monto.toLocaleString("es-AR", { minimumFractionDigits: 2 })}`
        : "-";

    const porciones = document.createElement("span");
    porciones.className = "menu-meta-porciones";
    porciones.textContent = plato.plato_para ? `Para ${plato.plato_para}` : (plato.categoria || "");

    const espera = document.createElement("span");
    espera.className = "menu-meta-espera";
    espera.textContent = plato.tiempo_espera ? `${plato.tiempo_espera} min` : "";

    meta.append(precio, porciones, espera);
    carta.append(titulo, descripcion, receta, meta);

    return carta;
}

async function cargarMenu() {
    const contenedor = document.getElementById("contenedor-menu") || document.querySelector(".menu-grid");
    if (!contenedor) return;

    contenedor.innerHTML = "<p>Cargando menú...</p>";

    try {
        const res = await fetch(`${API_BASE_URL}/comidas`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const platos = await res.json();

        if (!Array.isArray(platos) || platos.length === 0) {
            contenedor.innerHTML = "<p>No hay platos disponibles.</p>";
            return;
        }

        contenedor.replaceChildren();
        platos.forEach((plato) => {
            contenedor.appendChild(crearCartaPlato(plato));
        });
    } catch (err) {
        console.error("Error al cargar menú:", err);
        contenedor.innerHTML = "<p>No se pudo cargar el menú.</p>";
    }
}

window.addEventListener("DOMContentLoaded", cargarMenu);