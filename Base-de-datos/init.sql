/* ENTIDAD: COMIDAS */
CREATE TABLE comidas (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(75) NOT NULL,                                           /* El nombre de la comida */
    precio DECIMAL NOT NULL,                                               /* El precio de la comida*/
    categoria VARCHAR(50) NOT NULL,                                        /* La categoría de la comida. Ejemplo: Entradas, Postres, Bebidas, etc */
    descripcion TEXT NOT NULL,                                             /* Una breve descripción sobre la comida */
    tiempo_espera SMALLINT NOT NULL,                                       /* El tiempo que tarda en hacerse la comida */
    plato_para SMALLINT NOT NULL,                                           /* La cantidad de personas para la que es el plato de comida */
    imagen_url_comida TEXT NOT NULL,                                       /* Una imagen de la comida */
    disponible BOOLEAN NOT NULL                                            /* TRUE si está disponible para pedir o FALSE si no lo está*/
);

/* ENTIDAD: RECETAS */
CREATE TABLE recetas (
    id SERIAL PRIMARY KEY,
    comida_id INT UNIQUE NOT NULL REFERENCES comidas(id) ON DELETE CASCADE,         /* Relación uno a uno (1-1) con la tabla comidas */
    tiempo_preparacion INT NOT NULL,                                            /* El tiempo que toma la preparación de la receta */
    ingredientes TEXT NOT NULL,                                                  /* Los ingredientes que usa la receta */
    cantidad_porciones SMALLINT NOT NULL,                                       /* La cantidad de porciones o de alimentos que salen con la receta */
    pasos_elaboracion TEXT NOT NULL                                             /* Los pasos que se requieren para la elaboración de la receta */
);

/* ENTIDAD: MESAS */
CREATE TABLE mesas (
    id SERIAL PRIMARY KEY,
    numero INT UNIQUE NOT NULL,                                            /* El número de cada mesa (NO ES LO MISMO QUE EL ID) */
    capacidad SMALLINT NOT NULL,                                           /* ¿Cuántas personas entran en cada mesa? */
    estado VARCHAR(20) NOT NULL,                                           /* El estado actual de la mesa. Ejemplo: ocupada, desocupada o con reserva */
    sector VARCHAR(50) NOT NULL                                            /* El sector donde está la mesa (si está en primer piso, planta baja, etc) */
);

/* ENTIDAD: RESERVAS */
CREATE TABLE reservas (
    id SERIAL PRIMARY KEY,
    mesa_id INT NOT NULL REFERENCES mesas(id) ON DELETE CASCADE,                /* Relación uno a muchos (1-n) con la tabla mesas */
    codigo_reserva VARCHAR(100) UNIQUE NOT NULL,                           /* El código de la reserva (necesario para poder acceder a la mesa) */
    nombre_cliente TEXT NOT NULL,                                          /* El nombre bajo el que estará la mesa de la reserva */
    cantidad_personas SMALLINT NOT NULL,                                   /* La cantidad de personas que van a ser */
    fecha_reserva VARCHAR(40) NOT NULL,                                    /* La fecha en la cual se reserva. Ejemplo: 13/11/2026 */
    hora_reserva VARCHAR(30) NOT NULL,                                     /* La hora a la cual reserva. Ejemplo: 19:30 hs */
    telefono_contacto VARCHAR(30) NOT NULL,                                /* El teléfono de la persona que reserva */
    observaciones_comentarios TEXT NULL                                    /* Algunos comentarios o aclaraciones sobre su reserva */
);

/* ENTIDAD: EMPLEADOS */
CREATE TABLE empleados (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,                                           /* El nombre del empleado */
    dni BIGINT UNIQUE NOT NULL,                                            /* El dni del empleado */
    telefono VARCHAR(30) NOT NULL,                                         /* El teléfono de contacto del empleado */
    rol TEXT NOT NULL                                                      /* El rol del empleado (mozo, parrillero, cajero, etc) */
);

/* ENTIDAD: TURNOS */
CREATE TABLE turnos (
    id SERIAL PRIMARY KEY,
    dia VARCHAR(50) NOT NULL,                                              /* El día del turno */
    horario_inicio VARCHAR(30) NOT NULL,                                   /* El horario de inicio del turno */
    horario_final VARCHAR(30) NOT NULL,                                    /* El horario de finalización del turno */
    activo BOOLEAN NOT NULL                                                /* TRUE si el turno está activo o FALSE si el turno ya expiró */
);

/* ENTIDAD: RESEÑAS */
CREATE TABLE resenias (
    id SERIAL PRIMARY KEY,
    comida_id INT NOT NULL REFERENCES comidas(id) ON DELETE CASCADE,        /* Relación uno a muchos (1-n) con la tabla comidas */
    nombre_cliente VARCHAR(50) NOT NULL,                                /* Nombre del cliente que envía la reseña */
    calificacion SMALLINT NOT NULL,                                     /* Calificación del plato, servicio y lugar (del 1 al 10) */
    comentario TEXT NOT NULL,                                           /* Un breve comentario que detalle la opinión */
    fecha VARCHAR(30) NOT NULL                                         /* El día en que se hizo la reseña (importante para ver si es vieja o reciente) */
);

/* TABLA INTERMEDIA: EMPLEADOS_TURNOS (NO CUENTA COMO ENTIDAD) RELACIÓN MUCHOS A MUCHOS (n-m) */
CREATE TABLE empleados_turnos (
    id SERIAL PRIMARY KEY,
    empleado_id INT NOT NULL REFERENCES empleados(id) ON DELETE CASCADE,    /* Si se elimina el empleado, se elimina la asignación del empleado del turno */
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,          /* Si se elimina el turno, se elimina la asignación del empleado del turno */
    asistencia_empleado VARCHAR(30) NOT NULL,                               /* El empleado estuvo presente o ausente */
    UNIQUE (empleado_id, turno_id)                                          /* Evita duplicar el mismo turno al mismo empleado */    
);

