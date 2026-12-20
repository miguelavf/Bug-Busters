/* ENTIDAD: MENU */
CREATE TABLE menu (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) UNIQUE NOT NULL CHECK (length(trim(nombre)) >= 3),                     /* El nombre de la comida/bebida/postre/etc */
    precio DECIMAL(10,2) NOT NULL CHECK (precio > 0),                                          /* El precio de la comida/bebida/postre/etc */
    categoria VARCHAR(100) NOT NULL CHECK (                                                    /* La categoria de la comida/bebida/postre/etc. Ejemplo: Entrada, Plato principal, Postre, Bebida */
        lower(trim(categoria)) IN ('entrada', 'plato principal', 'postre', 'bebida', 'plato estrella; el tercer grande')
    ),   
    descripcion TEXT NOT NULL CHECK (length(trim(descripcion)) >= 3),                          /* Una breve descripcion sobre la comida/bebida/postre/etc */
    tiempo_espera SMALLINT NOT NULL CHECK (tiempo_espera > 0),                                 /* El tiempo que tarda en hacerse la comida/bebida/postre/etc */
    plato_para SMALLINT NOT NULL CHECK (plato_para > 0),                                       /* La cantidad de personas para la que es el plato de comida/bebida/postre/etc */
    imagen_url TEXT NOT NULL CHECK (                                                           /* Una imagen de la comida/bebida/postre/etc */
        length(trim(imagen_url)) >= 5 AND imagen_url ~ '^/images/[A-Za-z0-9._-]+$'
    ),                                                                 
    disponible BOOLEAN NOT NULL                                                                /* TRUE si esta disponible para pedir o FALSE si no lo esta*/
);

/* ENTIDAD: RECETAS */
CREATE TABLE recetas (
    id SERIAL PRIMARY KEY,
    menu_id INT UNIQUE NOT NULL REFERENCES menu(id),                                         /* Relacion uno a uno (1-1) con la tabla menu */
    tiempo_preparacion SMALLINT NOT NULL CHECK (tiempo_preparacion > 0),                     /* El tiempo que toma la preparacion de la receta */
    ingredientes TEXT NOT NULL CHECK (length(trim(ingredientes)) >= 3),                      /* Los ingredientes que usa la receta */
    cantidad_porciones SMALLINT NOT NULL CHECK (cantidad_porciones > 0),                     /* La cantidad de porciones o de alimentos que salen con la receta */
    pasos_elaboracion TEXT NOT NULL CHECK (length(trim(pasos_elaboracion)) >= 3),            /* Los pasos que se requieren para la elaboracion de la receta */
    autor_nombre VARCHAR(100) NULL CHECK (                                                   /* El nombre completo de la persona que creo esta receta */
        autor_nombre IS NULL OR (length(trim(autor_nombre)) >= 3 AND autor_nombre ~ '^[A-Za-zÁÉÍÓÚáéíóúÑñ-]+( [A-Za-zÁÉÍÓÚáéíóúÑñ-]+)*$')                                                        
    )
);

/* ENTIDAD: MESAS */
CREATE TABLE mesas (
    id SERIAL PRIMARY KEY,
    numero INT UNIQUE NOT NULL CHECK (numero > 0),                                                               /* El numero de cada mesa (NO ES LO MISMO QUE EL ID) */
    capacidad SMALLINT NOT NULL CHECK (capacidad BETWEEN 1 AND 15),                                              /* ¿Cuantas personas entran en cada mesa? */
    estado VARCHAR(100) NOT NULL CHECK (                                                                         /* El estado actual de la mesa. Ejemplo: ocupada, desocupada, reservada o fuera de servicio */
        lower(trim(estado)) IN ('ocupada', 'desocupada', 'reservada', 'fuera de servicio')
    ),                                                           
    sector VARCHAR(100) NOT NULL CHECK (                                                                         /* El sector donde esta la mesa (si esta en primer piso, planta baja, etc) */
        lower(trim(sector)) IN ('sector vip', 'patio', 'salon principal', 'salón principal', 'subsuelo', 'primer piso', 'planta baja')
    ),    
    en_servicio BOOLEAN NOT NULL,                                                                                /* TRUE si la mesa se encuentra habilitada o FALSE si esta fuera de servicio */
    observaciones TEXT NULL CHECK (observaciones IS NULL OR length(trim(observaciones)) >= 3),                   /* Aclaraciones sobre la mesa. Ejemplo: No puede usarse por personas en silla de ruedas, no tiene aire acondicionado, etc */
    es_vip BOOLEAN NOT NULL,                                                                                     /* Son las mesas especiales. TRUE si es una mesa VIP (para famosos o celebridades) o FALSE si es para cualquier persona */ 
    CHECK ((lower(trim(estado)) = 'fuera de servicio' AND en_servicio = FALSE) OR (lower(trim(estado)) <> 'fuera de servicio' AND en_servicio = TRUE)
    )
);

/* ENTIDAD: RESERVAS */
CREATE TABLE reservas (
    id SERIAL PRIMARY KEY,
    mesa_id INT NOT NULL REFERENCES mesas(id),                                                                                          /* Relacion uno a muchos (1-n) con la tabla mesas */
    codigo_reserva VARCHAR(100) UNIQUE NOT NULL CHECK (                                                                                 /* El codigo de la reserva (necesario para poder acceder a la mesa) */
        length(trim(codigo_reserva)) >= 4 AND codigo_reserva ~ '^[A-Za-z0-9-]+$'                                                        
    ),                                                                                                                                  
    nombre_cliente VARCHAR(100) NOT NULL CHECK (                                                                                        /* El nombre bajo el que estara la mesa de la reserva */
        length(trim(nombre_cliente)) >= 3 AND nombre_cliente ~ '^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$'
    ),
    cantidad_personas SMALLINT NOT NULL CHECK (cantidad_personas BETWEEN 1 AND 15),                                                     /* La cantidad de personas que van a ser */
    fecha_reserva DATE NOT NULL CHECK (fecha_reserva BETWEEN '2020-01-01' AND '2027-12-31'),                                            /* La fecha en la cual se reserva. Ejemplo: 2026-11-13 */
    hora_reserva TIME NOT NULL CHECK (                                                                                                  /* La hora a la cual se reserva. Ejemplo: 19:30 */
        (hora_reserva BETWEEN '11:00' AND '16:00') OR (hora_reserva >= '18:30' OR hora_reserva <= '01:00')
    ),
    telefono_contacto BIGINT NOT NULL CHECK (telefono_contacto BETWEEN 10000000 AND 999999999999999),                                   /* El telefono de la persona que reserva */
    observaciones_comentarios TEXT NULL CHECK (observaciones_comentarios IS NULL OR length(trim(observaciones_comentarios)) >= 3)       /* Algunos comentarios o aclaraciones sobre su reserva */
);

/* ENTIDAD: EMPLEADOS */
CREATE TABLE empleados (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL CHECK (                                                               /* El nombre del empleado */
        length(trim(nombre)) >= 3 AND nombre ~ '^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$'
    ),
    dni BIGINT UNIQUE NOT NULL CHECK (dni BETWEEN 1000000 AND 99999999),                               /* El dni del empleado */
    telefono BIGINT NOT NULL CHECK (telefono BETWEEN 10000000 AND 999999999999999),                    /* El telefono de contacto del empleado */
    rol VARCHAR(100) NOT NULL CHECK (                                                                  /* El rol del empleado (mozo, cajero, parrillero, encargado) */
        lower(trim(rol)) IN ('mozo', 'parrillero', 'cajero', 'encargado')
    ),                                                                                
    sueldo_mensual DECIMAL(10,2) NOT NULL CHECK (sueldo_mensual > 0),                                  /* La plata que cobra el empleado mensualmente */ 
    anio_ingreso SMALLINT NOT NULL CHECK (anio_ingreso BETWEEN 2020 AND 2026),                         /* El año en que el empleado comenzo a trabajar */
    cantidad_faltas SMALLINT NOT NULL CHECK (cantidad_faltas >= 0)                                     /* La cantidad de veces que el empleado falto a su turno (esto despues se descuenta del sueldo) */ 
);

/* ENTIDAD: TURNOS */
CREATE TABLE turnos (
    id SERIAL PRIMARY KEY,
    dia VARCHAR(100) NOT NULL CHECK (                                                                                                                /* El dia del turno */
        lower(trim(dia)) IN ('lunes', 'martes', 'miercoles', 'miércoles', 'jueves', 'viernes', 'sabado', 'sábado', 'domingo')                        
    ),
    horario_inicio TIME NOT NULL,                                                                                                                    /* El horario de inicio del turno */
    horario_final TIME NOT NULL,                                                                                                                     /* El horario de finalizacion del turno */
    activo BOOLEAN NOT NULL,                                                                                                                         /* TRUE si el turno esta activo o FALSE si el turno ya expiro */
    observaciones TEXT NULL CHECK (observaciones IS NULL OR length(trim(observaciones)) >= 3),                                                       /* Aclaraciones generales sobre el turno o novedades de los empleados */
    cantidad_empleados SMALLINT NOT NULL CHECK (cantidad_empleados > 0),                                                                             /* La cantidad de empleados que se requieren para cubrir el turno */
    CHECK (horario_inicio >= '11:00' AND (horario_final > horario_inicio OR horario_final <= '01:00'))                                               
);

/* ENTIDAD: RESEÑAS */
CREATE TABLE resenias (
    id SERIAL PRIMARY KEY,
    menu_id INT NOT NULL REFERENCES menu(id),                                                   /* Relacion uno a muchos (1-n) con la tabla menu */
    nombre_cliente VARCHAR(100) NOT NULL CHECK (                                                /* Nombre del cliente que envia la reseña (validando con regex)*/
        length(trim(nombre_cliente)) >= 3 AND nombre_cliente ~ '^[A-Za-zÁÉÍÓÚáéíóúÑñ]+( [A-Za-zÁÉÍÓÚáéíóúÑñ]+)*$'                     
    ),                                                                                              
    calificacion SMALLINT NOT NULL CHECK (calificacion BETWEEN 1 AND 10),                       /* Calificacion del plato, servicio y lugar (del 1 al 10) */
    comentario TEXT NULL CHECK (comentario IS NULL OR length(trim(comentario)) >= 3),           /* Un breve comentario que detalle la opinion */
    fecha DATE NOT NULL CHECK (fecha BETWEEN '2020-01-01' AND CURRENT_DATE),                    /* El dia en que se hizo la reseña (importante para ver si es vieja o reciente) */
    recomendada BOOLEAN NOT NULL,                                                               /* TRUE si la recomienda o FALSE si no la recomienda */
    CHECK (
        (calificacion >= 6 AND recomendada = TRUE) OR (calificacion <= 5 AND recomendada = FALSE)
    )
);

/* TABLA INTERMEDIA: EMPLEADOS_TURNOS (NO CUENTA COMO ENTIDAD) RELACION MUCHOS A MUCHOS (n-m) */
CREATE TABLE empleados_turnos (
    id SERIAL PRIMARY KEY,
    empleado_id INT NOT NULL REFERENCES empleados(id) ON DELETE CASCADE,                                                          /* Si se elimina el empleado, se elimina la asignacion del empleado del turno */
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE CASCADE,                                                                /* Si se elimina el turno, se elimina la asignacion del empleado del turno */
    asistencia_empleado VARCHAR(100) NOT NULL CHECK (                                                                             /* El empleado estuvo presente, ausente o llegó tarde */
        lower(trim(asistencia_empleado)) IN ('presente', 'ausente', 'tarde')
    ),                     
    horas_extras SMALLINT NOT NULL CHECK (horas_extras >= 0),                                                                     /* La cantidad de horas extras que trabajo el empleado en su turno */
    feriados BOOLEAN NOT NULL,                                                                                                    /* TRUE si, a pesar del feriado, el empleado cubrio su turno o FALSE si no lo hizo */
    UNIQUE (empleado_id, turno_id)                                                                                                /* Evito duplicar el mismo turno al mismo empleado */    
);




/* INSERTO DATOS */
INSERT INTO menu (nombre, precio, categoria, descripcion, tiempo_espera, plato_para, imagen_url, disponible)
VALUES
    ('Churrasco', 40999.00, 'Plato principal', 'Un corte clasico de carne vacuna jugosa sacada de la parrilla al punto justo, acompañado de un plato de papas fritas', 30, 2, '/images/churrasco.jpg.jpeg', TRUE),
    ('Vacio', 75999.00, 'Plato principal', 'Un corte de carne sacado al punto justo de la parrilla, acompañado de un plato de papas fritas', 30, 4, '/images/vacio.jpg.jpeg', TRUE),
    ('Tira de asado', 45000.00, 'Plato principal', 'Una tira de asado a la parrilla con papas fritas y chimichurri', 25, 2, '/images/tira-asado.jpg.jpeg', FALSE),
    ('Rabas', 19999.00, 'Entrada', 'Una entrada con unas rabas a la parrilla para picar antes del plato principal', 10, 1, '/images/rabas.jpg.jpeg', TRUE),
    ('Empanadas', 4000.00, 'Entrada', 'Empanadas del gusto que quiera el cliente como entrada previo al buen asado', 15, 1, '/images/empanadas.jpg.jpeg', TRUE),
    ('Choripan', 8000.00, 'Entrada', 'Un chori para calentar el apetito antes del buen plato', 25, 1, '/images/choripan.jpg.jpeg', TRUE),
    ('Flan casero con dulce de leche', 9000.00, 'Postre', 'Un flan casero mixto repleto de dulce de leche y crema por si te quedaste con hambre', 20, 1, '/images/flan.jpg.jpeg', TRUE),
    ('Helado', 7000.00, 'Postre', 'Un plato lleno de helado para cerrar un asado de calidad', 15, 1, '/images/helado.jpg.jpeg', TRUE),
    ('Postrecito', 4000.00, 'Postre', 'Un postrecito para el menu infantil (menores de 10 años)', 15, 1, '/images/postrecito.jpg.jpeg', FALSE),
    ('Coca cola', 4999.00, 'Bebida', 'Una coca cola fresca para acompañar el asado', 1, 1, '/images/coca-cola.jpg.jpeg', TRUE),
    ('Agua', 3000.00, 'Bebida', 'Un agua bien fresca para bajar la comida', 1, 1, '/images/agua.jpg.jpeg', TRUE),
    ('Agua saborizada', 4000.00, 'Bebida', 'Un agua saborizada con un sticker del ciclon para el recuerdo', 1, 1, '/images/agua-saborizada.jpg.jpeg', TRUE),
    ('Asado estrella Ciclon +37', 2014.00, 'Plato estrella; El tercer grande', 'EL MEJOR ASADO DE ARGENTINA; HAY UNA COSA QUE NUNCA VAN A ENTENDER', 27, 3, '/images/plato-especial.jpg.jpeg', TRUE);

INSERT INTO recetas (menu_id, tiempo_preparacion, ingredientes, cantidad_porciones, pasos_elaboracion, autor_nombre)
VALUES 
    (1, 30, 'Churrasco de res (bife angosto), sal parrillera, aceite de oliva, pimienta negra, ajo, chimichurri, salsa criolla y papas, entre otros', 2, 'Sacar la carne 20-30 min antes de empezar, encender fuego fuerte, limpiar y engrasar la parrilla, sellar 3-5 min hasta ver jugo en la superficie, dar vuelta y cocinar 2 min mas, reposar 3 min y servir', 'Martiniano el parrillero'),
    (2, 30, 'Corte de carne entera, sal gruesa, carbon vegetal o leña, ajo, pimienta en grano, chimichurri, salsa de soja, entre otros', 4, 'Salar 15-20 min antes, preparar brasas a fuego moderado, cocinar del lado de la membrana 1 hora sin planchar, dar vuelta con pinza y cocinar 30 min hasta el punto justo, reposar 5 min en tabla y cortar con las fibras', 'Miguel salsa de soja'),
    (3, 25, 'Tira de asado (entre 300 g y 500 g por persona), sal parrillera, carbon o leña, pimienta negra molida, chimichurri, entre otros', 2, 'Atemperar la carne 30 min antes y salar, preparar brasas parejas a fuego medio suave y apoyar la tira del lado del hueso durante un rato, dar vuelta con pinza cuando este al 80% de coccion y dorar del lado de la carne 10 min, reposar 5 min, cortar entre huesos y servir', 'Ian el asador'),
    (4, 10, 'Tubos de calamar limpios, harina, huevos, aceite de girasol, sal, limon, entre otros', 1, 'Cortar los calamares en aros de 1 cm y secarlos bien, batir huevos condimentados y rebozar, freír en abundante aceite caliente, escurrir en papel, salar y servir con limon', 'Master-Chef'),
    (5, 15, 'Tapas para empanadas, aceite, carne picada, verduras, jamon, queso, sal, pimiento, huevo, entre otros', 1, 'Freir cebolla y morron en aceite o grasa, cocinar la carne con condimentos, dejar enfriar por completo y sumarle el huevo duro, armar las empanadas y cocinarlas sobre la parrilla a fuego suave unos 5 minutos por lado hasta dorar y cerrarlas bien', 'Miguel el panadero'),
    (6, 25, 'Chorizo parrillero, pan, chimichurri, salsa criolla, aderezos, extras (quesos, cebolla caramelizada, etc), entre otros', 1, 'Cocinar los chorizos enteros a fuego medio-bajo unos 15 minutos por lado con una sola vuelta, abrir, dorar el interior en la parrilla unos 10 minutos mas, tostar el pan cortado al medio y armar con chimichurri o salsa criolla', 'Martiniano el choripanero'),
    (7, 20, 'Leche entera, dulce de leche, huevos, azucar, esencia de vainilla, entre otros', 1, 'Hacer caramelo con 200 g de azucar, tibiar la leche, integrar 500 g de dulce de leche y mezclar suavemente con los huevos batidos, colar en la flanera y cocinar a fuego bajo, enfriar, llevar a la heladera y desmoldar con dulce de leche', 'Sergio el postrero'),
    (8, 15, 'Sabores basicos (vainilla, dulce de leche, chocolate, etc), salsas extras, conos, potes grandes, entre otros', 1, 'Servir el gusto pedido por el cliente en dos o tres bochas dentro del cucurucho o pote y agregarle la salsa requerida por el cliente', 'Matias el heladero'),
    (9, 15, 'Banana con dulce de leche, flan caramelizado, chocolate con vainilla, huevos, azucar, leche, entre otros', 1, 'Caramelo: fundir azucar a fuego medio moviendo el molde sin revolver y enfriar. Mezcla: integrar huevos, azucar, vainilla y leche tibia a temperatura ambiente sin batir demasiado y colar sobre el molde. Coccion: moldear a baño maria tapado por papel aluminio durante 1 hora hasta que pinche limpio. Servido: enfriar, llevar a la heladera un par de horas, desmoldar y servir con dulce de leche o crema', 'Isaac el postrero'),
    (13, 27, 'Receta especial: Tira de asado, vacio, entraña, chorizo criollo, morcilla, salchicha parrillera, chinchulines, mollejas, riñones, chimichurri, sal parrillera, entre otros', 3, 'Poner un partido del Ciclon y meter todo a la parrilla', 'Matias el Cuervo');

INSERT INTO mesas (numero, capacidad, estado, sector, en_servicio, observaciones, es_vip)
VALUES 
    (1, 4, 'Reservada', 'Sector VIP', TRUE, 'Contiene juegos de mesa', TRUE),
    (2, 2, 'Reservada', 'Patio', TRUE, NULL, FALSE),
    (3, 6, 'Reservada', 'Salon principal', TRUE, 'Debajo del aire acondicionado', FALSE),
    (4, 4, 'Fuera de servicio', 'Subsuelo', FALSE, 'En reparacion, se rompio la mesa', FALSE),
    (5, 8, 'Reservada', 'Primer piso', TRUE, 'Contiene sillones', FALSE),
    (6, 2, 'Desocupada', 'Salon principal', TRUE, 'Pegada a la ventana que da hacia la calle', FALSE),
    (7, 3, 'Ocupada', 'Patio', TRUE, NULL, FALSE);

INSERT INTO reservas (mesa_id, codigo_reserva, nombre_cliente, cantidad_personas, fecha_reserva, hora_reserva, telefono_contacto, observaciones_comentarios)
VALUES
    (1, '2026-RESERVA-101-MGZ', 'Matias Guzman', 4, '2026-11-19', '23:30', 1154623786, 'Mesa VIP con juegos de mesa incluidos'),
    (5, '2026-RESERVA-102-MV', 'Miguel Vegas', 8, '2026-11-20', '20:00', 1183942561, 'Contiene sillones'),
    (2, '2026-RESERVA-MS', 'Martiniano Salvadores', 2, '2026-11-22', '18:30', 1125678243, NULL),
    (3, '2026-RESERVA-IL', 'Ian Lucca', 6, '2026-11-23', '15:00', 1154599815, 'Mesa debajo del aire acondicionado');

INSERT INTO empleados (nombre, dni, telefono, rol, sueldo_mensual, anio_ingreso, cantidad_faltas) 
VALUES
    ('Emmanuel Mas', 39654231, 1159842376, 'Mozo', 1400000.00, 2025, 0),
    ('Nestor Ortigoza', 35423162, 1178629419, 'Parrillero', 2000000.00, 2022, 3),
    ('Leandro Romagnoli', 36498222, 1192411221, 'Encargado', 1000000.00, 2026, 0),
    ('Julio Buffarini', 42229845, 1126643351, 'Cajero', 900000.00, 2025, 2),
    ('Sebastian Torrico', 33455218, 1175612107, 'Mozo', 1500000.00, 2024, 0),
    ('Martin Cauteruccio', 28746102, 1129064315, 'Parrillero', 2400000.00, 2023, 1);

INSERT INTO turnos (dia, horario_inicio, horario_final, activo, observaciones, cantidad_empleados)
VALUES 
    ('Miercoles', '19:00', '23:59', TRUE, NULL, 2),
    ('Sabado', '17:00', '23:00', FALSE, 'Tuvo libre por feriado', 2),
    ('Domingo', '18:00', '23:30', TRUE, NULL, 1),
    ('Viernes', '20:00', '23:59', TRUE, 'Llego tarde por el trafico', 1),
    ('Martes', '19:00', '23:59', TRUE, NULL, 2),
    ('Jueves', '17:00', '23:00', TRUE, 'Llego tarde porque nacio su hijo', 2);

INSERT INTO resenias (menu_id, nombre_cliente, calificacion, comentario, fecha, recomendada)
VALUES 
    (13, 'Matias Guzman', 10, 'El mejor plato que probe en mi vida y los colores hicieron la cena todavia mas linda, una maravilla', '2026-11-19', TRUE),
    (7, 'Martiniano Salvadores', 10, 'El mejor flan casero que probe en mi vida, el dulce de leche le daba el toque final', '2026-11-20', TRUE),
    (1, 'Miguel Vegas', 10, 'El churrasco mas rico y jugoso que probe en mi vida', '2026-11-22', TRUE),
    (4, 'Ian Lucca', 10, 'La mejor entrada que probe en mi vida, era tan buena que la pongo a la par del asado', '2026-11-23', TRUE);

INSERT INTO empleados_turnos (empleado_id, turno_id, asistencia_empleado, horas_extras, feriados)
VALUES 
    (2, 2, 'Ausente', 0, TRUE),
    (3, 1, 'Presente', 2, FALSE),
    (4, 6, 'Tarde', 0, FALSE),
    (1, 5, 'Presente', 3, FALSE),
    (6, 4, 'Tarde', 0, FALSE),
    (5, 3, 'Presente', 1, FALSE);
