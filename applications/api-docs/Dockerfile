# Simple Redoc hosting via nginx
FROM nginx:alpine
COPY index.html /usr/share/nginx/html/index.html
# Copy main spec and referenced component files
COPY ./*.yaml /usr/share/nginx/html/
COPY ./components /usr/share/nginx/html/components
# Serve the pinned ReDoc bundle without fetching a CDN asset.
COPY vendor/redoc.standalone.js.gz vendor/LICENSE.redoc /usr/share/nginx/html/vendor/
RUN gzip -d /usr/share/nginx/html/vendor/redoc.standalone.js.gz
