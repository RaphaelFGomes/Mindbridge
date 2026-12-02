# syntax=docker/dockerfile:1
# The web UI (Next.js standalone server). Build from the repository root:
#   docker build -f apps/web/Dockerfile -t mindbridge-web .
# Configure at run time: MINDBRIDGE_API_URL (the API, as the server reaches it).
# Never set MINDBRIDGE_API_KEY here: it would skip the login for everyone.
ARG NODE_IMAGE=node:26-slim

FROM ${NODE_IMAGE} AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
COPY package.json ./
RUN npm install --global --no-fund --no-audit \
    "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
COPY pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.mjs ./
RUN pnpm fetch
COPY . .
# Builds the workspace packages the web app imports first (turbo ^build).
RUN pnpm install --frozen-lockfile --prefer-offline \
 && pnpm exec turbo run build --filter @mindbridge/web

FROM ${NODE_IMAGE}
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
# Debian's security fixes published since the base image was built (the tag
# lags: libzstd1 was one HIGH fix behind on 2026-12-02). Then npm, npx and
# corepack go, with their own dependencies and advisories: the runtime needs
# node only.
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get upgrade --yes \
 && rm -rf /var/lib/apt/lists/* \
    /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
# The only place Next.js writes at run time.
RUN mkdir -p apps/web/.next/cache && chown node:node apps/web/.next/cache
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/login').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
