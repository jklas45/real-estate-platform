# Production image (multi-stage). Build from the repo root so ./shared is in context:
#   docker build -f client/Dockerfile -t real-estate-client .
# Defaults to a same-origin API (/api), proxied by nginx to the api service.
FROM node:20-alpine AS build
WORKDIR /repo/client
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
COPY client/package*.json ./
RUN npm ci && test -d node_modules/.bin
COPY shared /repo/shared
COPY client/ ./
RUN npm run build

# Unprivileged NGINX: master and workers run as user "nginx" (UID 101), never root,
# so it listens on 8080 (ports below 1024 need root).
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/client/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
