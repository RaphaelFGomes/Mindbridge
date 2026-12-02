# syntax=docker/dockerfile:1
# The REST API. Build from the repository root:
#   docker build -f apps/api/Dockerfile -t mindbridge-api .
# The same image applies migrations and manages keys:
#   docker run --rm -e DATABASE_URL=... mindbridge-api node dist/scripts/migrate.js
ARG NODE_IMAGE=node:26-slim

FROM ${NODE_IMAGE} AS build
WORKDIR /repo
ENV TURBO_TELEMETRY_DISABLED=1
# The pnpm version the repository pins (package.json "packageManager").
COPY package.json ./
RUN npm install --global --no-fund --no-audit \
    "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
# Every locked package first: this layer changes only with the lockfile.
COPY pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.mjs ./
RUN pnpm fetch
COPY . .
RUN pnpm install --frozen-lockfile --prefer-offline \
 && pnpm --filter @mindbridge/api build \
 && pnpm --filter @mindbridge/api --prod deploy /app

FROM ${NODE_IMAGE}
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4000
WORKDIR /app
# Debian's security fixes published since the base image was built (the tag
# lags: libzstd1 was one HIGH fix behind on 2026-12-02). Then npm, npx and
# corepack go, with their own dependencies and advisories: the runtime needs
# node only.
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get upgrade --yes \
 && rm -rf /var/lib/apt/lists/* \
    /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
# Owned by root, run as node: the process can read its code but not change it.
COPY --from=build /app ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/server.js"]
