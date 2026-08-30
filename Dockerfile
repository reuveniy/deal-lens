# syntax=docker/dockerfile:1
# DealLens app image (spec §6): one Node process serving the SPA, /storybook,
# /api/* and the internal /metrics port. Contains NO data files — data/raw and
# runtime state are volumes mounted by ops/docker-compose.yml (DATA_DIR/STATE_DIR).

# ---- build: full install, build the web SPA + Storybook ------------------------
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/
COPY packages/pipeline/package.json packages/pipeline/
RUN npm ci

COPY tsconfig.base.json tsconfig.json ./
COPY packages/shared packages/shared
COPY packages/web packages/web
RUN npm run build -w @deallens/web && npm run storybook:build -w @deallens/web

# ---- prod-deps: runtime node_modules for server (+ its workspace deps) ---------
FROM node:22-alpine AS prod-deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/
COPY packages/pipeline/package.json packages/pipeline/
RUN npm ci --omit=dev -w @deallens/server

# ---- runtime -------------------------------------------------------------------
FROM node:22-alpine
ENV NODE_ENV=production \
    DATA_DIR=/data \
    STATE_DIR=/state

# The server runs TS directly (shared is consumed as source); tsx is the runner.
RUN npm install -g tsx@4

WORKDIR /app
COPY --from=prod-deps /app /app
COPY tsconfig.base.json tsconfig.json ./
COPY packages/shared/tsconfig.json packages/shared/
COPY packages/shared/src packages/shared/src
COPY packages/server/tsconfig.json packages/server/
COPY packages/server/src packages/server/src
COPY --from=build /app/packages/web/dist packages/web/dist
COPY --from=build /app/packages/web/storybook-static packages/web/storybook-static

# Volume mount points (data read/written by the admin pipeline; state holds the
# LLM key, scraper flags, TLS cert — must survive redeploys).
RUN mkdir -p /data /state && chown -R node:node /data /state
USER node

EXPOSE 3000 9464
CMD ["tsx", "packages/server/src/index.ts"]
