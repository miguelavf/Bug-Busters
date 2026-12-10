# Usa Node.js para ejecutar la API Express.
FROM node:22-alpine

# Define el directorio de trabajo dentro del contenedor.
WORKDIR /app

# Copia primero los manifiestos para aprovechar la caché de dependencias de Docker.
COPY package*.json ./
# Instala desde package-lock.json y omite paquetes necesarios solo para desarrollo.
RUN npm ci --omit=dev

# Copia el código de la API y su conexión a PostgreSQL.
COPY db.js index.js ./

# Marca el entorno como producción y documenta el puerto interno de la API.
ENV NODE_ENV=production
EXPOSE 3000

# Inicia la API usando el script "start" definido en package.json.
CMD ["npm", "start"]
