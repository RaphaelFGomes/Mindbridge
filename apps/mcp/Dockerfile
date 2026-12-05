# syntax=docker/dockerfile:1
# The remote MCP server (Streamable HTTP, OAuth-protected). Build from the repository root:
#   docker build -f apps/mcp/Dockerfile -t mindbridge-mcp .
# Configure at run time: MINDBRIDGE_API_URL, MINDBRIDGE_API_KEY (its own key for the API),
# MINDBRIDGE_MCP_PUBLIC_URL, MINDBRIDGE_OAUTH_ISSUER, MINDBRIDGE_OAUTH_SUBJECT.
ARG NODE_IMAGE=node:26-slim

FROM ${NODE_IMAGE} AS build
WORKDIR /repo
ENV TURBO_TELEMETRY_DISABLED=1
COPY package.json ./
RUN npm install --global --no-fund --no-audit \
    "pnpm@$(node -p "require('./package.json').packageManager.split('@')[1]")"
COPY pnpm-lock.yaml pnpm-workspace.yaml .pnpmfile.mjs ./
RUN pnpm fetch
COPY . .
# Builds the workspace packages it imports first (turbo ^build), then keeps
# dist/ plus production dependencies, workspace packages copied in.
RUN pnpm install --frozen-lockfile --prefer-offline \
 && pnpm exec turbo run build --filter @mindbridge/mcp \
 && pnpm --filter @mindbridge/mcp --prod deploy /app

FROM ${NODE_IMAGE}
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4200
WORKDIR /app
# Debian's pending security fixes; npm, npx and corepack go (node is all it needs).
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get upgrade --yes \
 && rm -rf /var/lib/apt/lists/* \
    /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
# Owned by root, run as node.
COPY --from=build /app ./
USER node
EXPOSE 4200
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/http.js"]
