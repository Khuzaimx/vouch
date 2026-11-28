# One image for the API, worker and validator; docker-compose picks the service via working_dir.
FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
# Native modules (utf-8-validate, bufferutil) have no linux-arm64 prebuilds and compile on install.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared ./packages/shared
COPY services ./services
COPY deployments ./deployments

RUN pnpm install --frozen-lockfile --trust-lockfile --filter shared --filter api --filter worker --filter validator
RUN pnpm --filter shared build && pnpm --filter api build && pnpm --filter worker build && pnpm --filter validator build

ENV NODE_ENV=production
ENV PORT=3001
EXPOSE 3001

WORKDIR /app/services/api
CMD ["node", "dist/index.js"]
