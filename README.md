# 🔥 El Cuervo Parrilla

**El Cuervo Parrilla** es una aplicación web diseñada para gestionar la información y los servicios de un restaurante especializado en parrilla.

El proyecto permite administrar y consultar diferentes aspectos del restaurante, ofreciendo funcionalidades como la visualización del menú, la gestión de reservas, la publicación de reseñas y la consulta de información del personal.

La aplicación cuenta con una arquitectura cliente-servidor compuesta por:

- **Frontend:** desarrollado con HTML, CSS y JavaScript.
- **Backend:** desarrollado con Node.js y Express.
- **Base de datos:** PostgreSQL.
- **Infraestructura:** Docker, Docker Compose y Nginx.

---

## 📋 Funcionalidades principales

- 🍽️ **Menú:** visualización de platos organizados por categorías.
- 📅 **Reservas:** consulta de disponibilidad, creación, edición y eliminación de reservas.
- ⭐ **Reseñas:** publicación, edición y eliminación de reseñas de platos.
- 👥 **Personal:** consulta, creación, edición y eliminación de empleados y sus respectivos turnos.
- 🔌 **API REST:** gestión e intercambio de información entre el frontend y el backend.
- 🗄️ **Base de datos:** inicialización automática del esquema y carga de datos de ejemplo.

---

## 🛠️ Tecnologías utilizadas

| Tecnología | Descripción |
|---|---|
| HTML5 | Estructura de la aplicación |
| CSS3 | Diseño y estilos |
| JavaScript | Funcionalidad e interactividad |
| Node.js | Entorno de ejecución del backend |
| Express | Framework para la API REST |
| PostgreSQL | Sistema de gestión de bases de datos |
| Docker | Contenedorización de la aplicación |
| Docker Compose | Orquestación de contenedores |
| Nginx | Servidor web |

---

## 🚀 Instalación y configuración

### Requisitos previos

Para ejecutar el proyecto es necesario tener instalados:

- Docker
- Docker Compose

> **Nota:** No es necesario instalar Node.js ni PostgreSQL directamente en el equipo si se utiliza Docker.

### 1. Clonar el repositorio

```bash
git clone [https://github.com/miguelavf/Bug-Busters.git](https://github.com/miguelavf/Bug-Busters.git)
cd Bug-Busters
```

### 2. Construir y levantar los contenedores

Ejecutar el siguiente comando desde el directorio raíz del proyecto:

```bash
docker compose up --build
```

### 3. Acceder a la aplicación

Una vez iniciados los contenedores, el sistema estará disponible en:

🌐 **http://localhost:8080**

---

## 🛑 Detener el sistema

Para detener los contenedores sin eliminar los datos almacenados:

```bash
docker compose down
```

Si también se desea eliminar los volúmenes y los datos almacenados por PostgreSQL:

```bash
docker compose down -v
```

> **Importante:** El segundo comando elimina los datos persistidos de la base de datos.

---

## 💻 Uso del sistema

### 🏠 Página principal

Presenta información general sobre el restaurante, sus productos y los horarios de atención; además, desde la página principal se puede acceder al manejo de empleados y turnos ingresando la clave CICLÓN1908.

### 🍖 Menú

Permite consultar los platos disponibles, organizados en las siguientes categorías:

- Entradas
- Platos principales
- Postres
- Bebidas

### 📅 Reservas

El módulo de reservas permite:

- Buscar disponibilidad según fecha y horario.
- Seleccionar una mesa disponible.
- Crear nuevas reservas.
- Editar y actualizar reservas realizadas desde el navegador.
- Cancelar reservas realizadas desde el navegador.

**Horarios disponibles:**

| Turno | Horario |
|---|---|
| Almuerzo | 11:00 a 16:00 |
| Cena | 18:30 a 01:00 |

### ⭐ Reseñas

Los usuarios pueden interactuar con las reseñas de los platos mediante las siguientes opciones:

- Seleccionar un plato.
- Ingresar un nombre y una calificación.
- Agregar comentarios.
- Indicar si recomiendan el plato.
- Editar y actualizar reseñas creadas desde el navegador.
- Eliminar reseñas creadas desde el navegador.

### 🔐 Acceso interno

El sistema dispone de una sección de acceso interno que permite consultar información del personal.

Para acceder, es necesario ingresar la palabra clave configurada en el sistema.

Una vez validada, se pueden consultar, agregar, editar/actualizar y eliminar registros en las tablas de:

- Empleados.
- Turnos.

---

## 📸 Capturas de pantalla

A continuación, se presentan algunas imágenes de las diferentes secciones de la aplicación.

### Página principal

![Página principal](capturas/pagina-principal.png)

### Menú

![Menú](capturas/menu.png)

### Reservas

![Reservas](capturas/reservas.png)

### Reseñas

![Reseñas](capturas/resenas.png)

### Panel de personal

![Panel de personal](capturas/panel-personal.png)

---

## 📁 Estructura del proyecto

```text
Bug-Busters/
│
├── frontend/
│   ├── imagenes/
│   ├── principal.html
│   ├── menu.html
│   ├── reservas.html
│   ├── resenias.html
│   ├── styles.css
│   └── archivos JavaScript
│
├── backend/
│   ├── index.js
│   ├── db.js
│   └── Dockerfile
│
├── Base-de-datos/
│   └── init.sql
│
└── docker-compose.yml
```

---

## 🗄️ Base de datos

El proyecto utiliza **PostgreSQL** para almacenar y gestionar la información del restaurante.

La base de datos está compuesta por las siguientes entidades:

| Entidad | Descripción |
|---|---|
| Menú | Información de los platos disponibles |
| Recetas | Datos de las recetas |
| Mesas | Información de las mesas del restaurante |
| Reservas | Registro de las reservas realizadas |
| Empleados | Información del personal |
| Turnos | Horarios de trabajo |
| Reseñas | Opiniones y calificaciones de los platos |

A su vez, además de las 7 entidades ya mencionadas, también se encuentra la Tabla Intermedia:

| EmpleadosTurnos | Relación entre empleados y turnos |

### Inicialización automática

Al iniciar una base de datos nueva, el backend ejecuta automáticamente el esquema SQL y carga datos de ejemplo.

Esto permite disponer de una estructura inicial lista para utilizar sin necesidad de configurar manualmente las tablas.

---

## 👨‍💻 Equipo de desarrollo

El proyecto fue desarrollado por el siguiente equipo:

| Integrantes |
|---|
| GUZMAN MATIAS |
| LUCCA IAN |
| SALVADORES MARTINIANO |
| VEGAS MIGUEL |

## 🔌 Endpoints principales y variables de entorno

- **Endpoints:** `GET /api/health`, `/api/menu` (y `/api/comidas`), `/api/recetas`, `/api/mesas`, `/api/reservas` (con filtro `?codigo=...` y validación de capacidad/servicio), `/api/empleados`, `/api/turnos`, `/api/empleados-turnos` y `/api/resenias` (con filtro `?menu_id=...` y calificación `1` a `10`).
- **Variables de entorno (con valores por defecto en `docker-compose.yml`):** `POSTGRES_DB` (`parrilla`), `POSTGRES_USER` (`postgres`), `POSTGRES_PASSWORD` (`postgres`), `POSTGRES_PORT` (`5432`), `PORT` (`3000`), `PGHOST` (`database` en Compose), `PGPORT` (`5432`), más `DATABASE_URL` y `DATABASE_SCHEMA_FILE` opcionales.

### Levantar backend y frontend por separado

- **Solo el backend:** con PostgreSQL corriendo y las variables de entorno de conexión configuradas (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` o `DATABASE_URL`), entrar a `backend/`, instalar dependencias (`npm install`) y arrancar el servidor (`npm start` o `npm run dev`).
- **Solo el frontend:** con el backend ya corriendo, servir la carpeta `frontend/` con un servidor web estático (por ejemplo, Nginx o un servidor HTTP estático local) apuntando al backend.


---

## 🔀 Flujo de trabajo y presentación

- El desarrollo se realizó en un repositorio privado de GitHub con ramas por funcionalidad, commits descriptivos y **Pull Requests** revisadas y aprobadas por compañeros antes de integrarse.
- Todo el código fue revisado y comprendido por los integrantes del grupo para su defensa y depuración en la presentación oral.


---

## 🤖 Uso de Inteligencia Artificial

Durante el desarrollo de este proyecto se utilizaron asistentes de IA (como Gemini y ChatGPT) como herramienta de apoyo para consultas puntuales, revisión de código y validación de errores. Todo el código incluido en el repositorio fue revisado, comprendido y probado por los integrantes del grupo para su correcta defensa y mantenimiento.

---


<p align="center">

  **🔥 El Cuervo Parrilla**

  *Una experiencia digital para gestionar la pasión por la parrilla.*

</p>

---
````[cite: 30]