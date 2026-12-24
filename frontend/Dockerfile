# Usa Nginx sobre Alpine para servir el frontend estático con una imagen liviana.
FROM nginx:alpine

# Reemplaza la configuración por defecto para que la ruta raíz abra principal.html.
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Copia HTML, JavaScript y CSS al directorio público de Nginx.
COPY . /usr/share/nginx/html/

# Documenta el puerto interno; docker-compose.yml lo publica como 8080 en el host.
EXPOSE 80
