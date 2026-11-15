
FROM nginx:alpine

# Eliminar la página predeterminada de Nginx
RUN rm -rf /usr/share/nginx/html/*

# Copiar los archivos del frontend
COPY . /usr/share/nginx/html/

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
