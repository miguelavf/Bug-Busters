/* ENTIDAD: COMIDAS */
CREATE TABLE comidas (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(40) NOT NULL,                                           /* El nombre de la comida */
    precio DECIMAL(10,2) NOT NULL,                                         /* El precio de la comida*/
    categoria VARCHAR(50) NOT NULL,                                        /* La categoría de la comida. Ejemplo: Entradas, Postres, Bebidas, etc */
    descripcion TEXT NOT NULL,                                             /* Una breve descripción sobre la comida */
    tiempo_espera SMALLINT NOT NULL,                                       /* El tiempo que tarda en hacerse la comida */
    plato_para SMALLINT NOT NULL,                                          /* La cantidad de personas para la que es el plato de comida */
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
    pasos_elaboracion TEXT NOT NULL,                                            /* Los pasos que se requieren para la elaboración de la receta */
    autor_nombre VARCHAR(40) NULL                                               /* El nombre completo de la persona que creó esta receta */
);

/* ENTIDAD: MESAS */
CREATE TABLE mesas (
    id SERIAL PRIMARY KEY,
    numero INT UNIQUE NOT NULL,                                            /* El número de cada mesa (NO ES LO MISMO QUE EL ID) */
    capacidad SMALLINT NOT NULL,                                           /* ¿Cuántas personas entran en cada mesa? */
    estado VARCHAR(20) NOT NULL,                                           /* El estado actual de la mesa. Ejemplo: ocupada, desocupada o con reserva */
    sector VARCHAR(50) NOT NULL,                                           /* El sector donde está la mesa (si está en primer piso, planta baja, etc) */
    en_servicio BOOLEAN NOT NULL,                                          /* TRUE si la mesa se encuentra habilitada o FALSE si está fuera de servicio */
    observaciones TEXT NULL,                                               /* Aclaraciones sobre la mesa. Ejemplo: No puede usarse por personas en silla de ruedas, no tiene aire acondicionado, etc */
    VIP BOOLEAN NOT NULL                                                   /* Son las mesas especiales. TRUE si es una mesa VIP (para famosos o celebridades) o FALSE si es para cualquier persona */ 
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
    rol TEXT NOT NULL,                                                     /* El rol del empleado (mozo, parrillero, cajero, etc) */
    sueldo_mensual DECIMAL(10,2) NOT NULL,                                       /* La plata que cobra el empleado mensualmente */ 
    anio_ingreso SMALLINT NOT NULL,                                        /* El año en que el empleado comenzo a trabajar */
    cantidad_faltas SMALLINT NOT NULL                                      /* La cantidad de veces que el empleado faltó a su turno (esto después se descuenta del sueldo) */ 
);

/* ENTIDAD: TURNOS */
CREATE TABLE turnos (
    id SERIAL PRIMARY KEY,
    dia VARCHAR(50) NOT NULL,                                              /* El día del turno */
    horario_inicio VARCHAR(30) NOT NULL,                                   /* El horario de inicio del turno */
    horario_final VARCHAR(30) NOT NULL,                                    /* El horario de finalización del turno */
    activo BOOLEAN NOT NULL,                                               /* TRUE si el turno está activo o FALSE si el turno ya expiró */
    observaciones TEXT NULL,                                               /* Aquí se notifica si el empleado llegó tarde a su turno y por qué */
    cantidad_empleados SMALLINT NOT NULL                                   /* La cantidad de empleados que se requieren para cubrir el turno */
);

/* ENTIDAD: RESEÑAS */
CREATE TABLE resenias (
    id SERIAL PRIMARY KEY,
    comida_id INT NOT NULL REFERENCES comidas(id) ON DELETE CASCADE,        /* Relación uno a muchos (1-n) con la tabla comidas */
    nombre_cliente VARCHAR(50) NOT NULL,                                /* Nombre del cliente que envía la reseña */
    calificacion SMALLINT NOT NULL,                                     /* Calificación del plato, servicio y lugar (del 1 al 10) */
    comentario TEXT NULL,                                               /* Un breve comentario que detalle la opinión */
    fecha VARCHAR(30) NOT NULL,                                         /* El día en que se hizo la resenia (importante para ver si es vieja o reciente) */
    recomendada BOOLEAN NOT NULL                                        /* TRUE si la recomienda o FALSE si no la recomienda */
);

/* TABLA INTERMEDIA: EMPLEADOS_TURNOS (NO CUENTA COMO ENTIDAD) RELACIÓN MUCHOS A MUCHOS (n-m) */
CREATE TABLE empleados_turnos (
    id SERIAL PRIMARY KEY,
    empleado_id INT NOT NULL REFERENCES empleados(id) ON DELETE CASCADE,    /* Si se elimina el empleado, se elimina la asignación del empleado del turno */
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,          /* Si se elimina el turno, se elimina la asignación del empleado del turno */
    asistencia_empleado VARCHAR(30) NOT NULL,                               /* El empleado estuvo presente o ausente */
    horas_extras SMALLINT NOT NULL,                                         /* La cantidad de horas extras que trabajó el empleado en su turno */
    feriados BOOLEAN NOT NULL,                                              /* TRUE si, a pesar del feriado, el empleado cubrió su turno o FALSE si no lo hizo */
    UNIQUE (empleado_id, turno_id)                                          /* Evita duplicar el mismo turno al mismo empleado */    
);




/* DATOS */
INSERT INTO comidas (nombre, precio, categoria, descripcion, tiempo_espera, plato_para, imagen_url_comida, disponible)
VALUES
    ('Churrasco', 40999.00, 'Plato principal', 'Un corte clásico de carne vacuna jugosa sacada de la parrilla al punto justo, acompaniado de un plato de papas fritas', 45, 2, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ5i4x_WjSV1fBWy5q2wMZjrOSW1uPr3WG6q65_TRfN3PiJ5WQ52-W5O25K&s=10', TRUE),
    ('Vacio', 75999.00, 'Plato principal', 'Un corte de carne sacada al punto justo de la parrilla acompaniada de un plato de papas fritas', 35, 4, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSpRP_rA7q6GpJrxZSXcYDs4jnwt7_ZVCwZf2pVy1eEsBQZx2qJ6scEwZU&s=10', TRUE ),
    ('Tira de asado', 45000.00, 'Plato principal', 'Una tira de asado a la parrilla con papas fritas y chimichurri' , 50, 2, 'https://media-cdn.tripadvisor.com/media/photo-s/12/56/95/19/tira-de-asado-a-la-parrilla.jpg', FALSE ),
    ('Rabas', 19999.00, 'Entrada', 'Una entrada con unas rabas a la parrilla para picar antes del plato principal', 10, 1, 'https://media-cdn.tripadvisor.com/media/photo-s/0f/d6/d7/ac/las-rabas-mas-ricas-de.jpg', TRUE ),
    ('Flan casero con dulce de leche', 9000.00, 'Postre', 'Un flan casero mixto repleto de dulce de leche y crema por si te quedaste con hambre', 7, 1, 'https://resizer.glanacion.com/resizer/v2/flan-bodegon-LNLADXTZBZFCFLTEBZBFIOIRDY.jpeg?auth=2fa8c8923cad5fe5ca54cb71054ca93e1c1b2c7da6faa116a2657a1884ad3706&width=420&height=280&quality=70&smart=true', TRUE ),
    ('Coca cola', 4999.00, 'bebida', 'Una coca cola fresca para acompaniar el asado', 1, 1, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRZL_3L9VcwZ29fz36IuEZ5y1nlSIW5vknvgta39aP_bg&s=10', TRUE );

