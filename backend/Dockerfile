# Usa Node.js para ejecutar la API Express.
FROM node:26-alpine 
# Última versión de Node.js LTS (Long Term Support).

# Define el directorio de trabajo dentro del contenedor.
WORKDIR /app

# Copia primero los manifiestos para aprovechar la caché de dependencias de Docker.
COPY backend/package*.json ./
# Instala desde package-lock.json y omite paquetes necesarios solo para desarrollo.
RUN npm ci --omit=dev

# Copia el código de la API y el esquema usado para inicializar una base nueva.
COPY backend/db.js backend/index.js ./
COPY Base-de-datos/init.sql ./
# El backend sirve también las páginas existentes para que puedan abrirse por el puerto 3000.d

# Marca el entorno como producción y documenta el puerto interno de la API.
ENV NODE_ENV=production
EXPOSE 3000

# Inicia la API usando el script "start" definido en package.json.
CMD ["npm", "start"]
