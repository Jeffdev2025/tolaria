# Tolaria in a browser, in a container.
#
# Tolaria ships as a Tauri desktop app; the Rust shell cannot run headless in a
# container in any useful way. What this image runs is the mode the repo already
# supports for browser QA: the Vite dev server, whose vault-API middleware reads and
# writes a real vault on disk while `src/mock-tauri` stands in for the native layer.
# That is the whole UI against real markdown files — not a mock.
#
# Dev server only. It exposes read/write filesystem endpoints for the mounted vault,
# so keep it bound to localhost (docker-compose.yml does).
FROM node:22-bookworm-slim

# husky's `prepare` script has no git repo to install hooks into.
ENV HUSKY=0

# pnpm 10, same major as CI. pnpm 11 stopped reading `package.json#pnpm`, which
# silently drops this repo's security overrides and its BlockNote/tiptap patches.
RUN npm install --global pnpm@10

WORKDIR /app

# The base image ships a non-root `node` user (uid 1000); own /app so the dev server
# can write its Vite cache without running as root.
RUN chown node:node /app
USER node

# Dependency layer: only re-runs when the manifests or the pnpm patches change.
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY --chown=node:node patches ./patches
COPY --chown=node:node mcp-server/package.json ./mcp-server/package.json
RUN pnpm install --frozen-lockfile

COPY --chown=node:node . .

EXPOSE 5173

CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]
