# syntax=docker/dockerfile:1.7
# RAUMSTROM website: static pages from dist/client plus the Node server for /api/* (server/server.mjs).
# Owner: backend-api. Operation, proxy, memory: docs/DEPLOYMENT.md.
#
# Build:   docker build -t raumstrom-website .
#          (runs `npm run build`, which stops while `npm run check:launch` reports open items, including the
#          mail DNS check; for a staging image: --build-arg BUILD_SCRIPT=build:staging)
# Run:     docker run --read-only --tmpfs /tmp:rw,noexec,nosuid,size=64m \
#            --memory=1536m --memory-swap=1536m --restart=unless-stopped \
#            --cap-drop=ALL --security-opt=no-new-privileges --pids-limit=256 \
#            --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 \
#            --env-file .env -p 127.0.0.1:8080:8080 raumstrom-website
#          Container memory limit 1536m (image work with sharp/libheif; 1 GB only after the security re-test
#          of the global memory budget P6-M-2, see docs/DEPLOYMENT.md).
#          Compose example: compose.prod.yml.
#
# Base image (P6-I-1): pinned by tag AND index digest (multi-arch, amd64 + arm64) in the literal FROM line of
# stage `node-basis`. Dependabot (.github/dependabot.yml, ecosystem docker) only reads literal FROM lines,
# not ARG defaults, and then updates tag and digest together (Node 22 only, majors ignored).
# Manual update (e.g. a Node security release before Dependabot runs):
#   docker buildx imagetools inspect node:<tag>-bookworm-slim --format '{{json .Manifest.Digest}}'
#   -> write tag and digest into the FROM line below, keep package.json engines in step.
# Digest below read on 2026-12-01 from Docker Hub with exactly that command.
# NODE_IMAGE can point the stages to another image for a test build (--build-arg NODE_IMAGE=<image>@sha256:…).
ARG NODE_IMAGE=node-basis
FROM node:22.23.4-bookworm-slim@sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d AS node-basis

# ---- 1: all dependencies + build ------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NODE_ENV=development \
    ASTRO_TELEMETRY_DISABLED=1
# Lockfile install without lifecycle scripts (.npmrc ignore-scripts); sharp/libheif ship prebuilt binaries.
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG BUILD_SCRIPT=build
# Optional for builds without network: LAUNCH_DNS=aus skips the mail DNS check (then check once with network).
ARG LAUNCH_DNS
ENV LAUNCH_DNS=${LAUNCH_DNS}
# Secrets are never part of the image (.dockerignore excludes .env*): the launch check therefore does not
# require them at build time (LAUNCH_SECRETS=laufzeit, logic in scripts/check-launch.mjs, architect). They are
# checked fail-secure at runtime instead: server/server.mjs exits on start if ALTCHA_HMAC_KEY, CSRF_SECRET,
# SMTP_* or MAIL_FROM are missing, too short or placeholders (server/env.mjs).
ARG LAUNCH_SECRETS=laufzeit
ENV LAUNCH_SECRETS=${LAUNCH_SECRETS}
RUN npm run ${BUILD_SCRIPT}

# ---- 2: production dependencies only --------------------------------------------------------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# ---- 3: runtime -----------------------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    MALLOC_ARENA_MAX=2 \
    ASTRO_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_UPDATE_NOTIFIER=false
# Remove npm/corepack from the runtime image (not needed to run, smaller attack surface).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
# Files owned by root and read-only for the app user; the app writes nothing (uploads stay in memory).
COPY --from=deps --chown=root:root /app/node_modules ./node_modules
COPY --from=build --chown=root:root /app/dist ./dist
COPY --from=build --chown=root:root /app/server ./server
COPY --chown=root:root package.json ./
USER node
EXPOSE 8080
# /healthz is answered by server/server.mjs before any other route.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
STOPSIGNAL SIGTERM
CMD ["node", "server/server.mjs"]
