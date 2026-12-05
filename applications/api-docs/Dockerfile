# Simple Redoc hosting via nginx
FROM nginx:alpine
COPY index.html /usr/share/nginx/html/index.html
# Copy main spec and referenced component files
COPY ./*.yaml /usr/share/nginx/html/
COPY ./components /usr/share/nginx/html/components
