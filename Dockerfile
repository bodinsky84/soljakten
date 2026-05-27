# syntax=docker/dockerfile:1.7
# Multi-stage build — minimal runtime, native bindings byggs i first stage.

# ----- Stage 1: bygg -----
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Verktyg som krävs för att bygga better-sqlite3 (Node-Gyp).
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Trimma till produktionsberoenden för runtime
RUN npm prune --omit=dev

# ----- Stage 2: runtime -----
FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/soljakten.db

# Kör som icke-root
RUN groupadd -r app && useradd -r -g app app \
  && mkdir -p /data && chown app:app /data

COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/dist ./dist
COPY --from=build --chown=app:app /app/scripts ./scripts
COPY --from=build --chown=app:app /app/package.json ./package.json

USER app

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.mjs"]
