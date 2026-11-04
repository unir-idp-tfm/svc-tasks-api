# syntax=docker/dockerfile:1

# --- Build ------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

# --- Runtime ----------------------------------------------------------------
FROM node:22-alpine AS runtime
WORKDIR /app
ARG APP_VERSION=dev
ENV NODE_ENV=production \
    APP_VERSION=$APP_VERSION \
    SERVICE_NAME=tasks-api \
    PORT=8080

# Unprivileged user (uid 1001), consistent with runAsNonRoot in Kubernetes.
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs app

COPY --from=build --chown=app:nodejs /app/package.json ./
COPY --from=build --chown=app:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=app:nodejs /app/dist ./dist

USER 1001
EXPOSE 8080
CMD ["node", "dist/server.js"]
