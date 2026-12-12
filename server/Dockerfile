# Production image (multi-stage). Build from the repo root so ./shared is in context:
#   docker build -f server/Dockerfile -t real-estate-api .
FROM node:20-alpine AS build
WORKDIR /repo/server
COPY server/package*.json ./
RUN npm ci && test -d node_modules/.bin
COPY shared /repo/shared
COPY server/ ./
RUN npm run build

FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /repo/server/dist ./dist
# Files stay owned by root and read-only to the app user: a compromised process
# can't rewrite its own code. The app runs as the unprivileged "node" user.
USER node
EXPOSE 5000
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-5000}/health || exit 1
CMD ["node", "dist/server/src/index.js"]
