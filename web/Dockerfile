FROM node:22-slim AS builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
# Native modules (utf-8-validate, bufferutil) have no linux-arm64 prebuilds and compile on install.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

# Baked into the client bundle at build time.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WC_PROJECT_ID
ENV NEXT_PUBLIC_WC_PROJECT_ID=$NEXT_PUBLIC_WC_PROJECT_ID
ARG NEXT_PUBLIC_FUJI_RPC_URL
ENV NEXT_PUBLIC_FUJI_RPC_URL=$NEXT_PUBLIC_FUJI_RPC_URL

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared ./packages/shared
COPY web ./web

# Install dependencies
RUN pnpm install --frozen-lockfile --trust-lockfile --filter shared --filter web
RUN pnpm --filter shared build

WORKDIR /app/web
ENV NEXT_TELEMETRY_DISABLED=1
# The 2 GB build host runs out of the default Node heap during next build; swap covers the rest.
ENV NODE_OPTIONS=--max-old-space-size=1800
RUN pnpm build

FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Copy standalone build and static assets to both root and subfolder paths
COPY --from=builder /app/web/.next/standalone ./
COPY --from=builder /app/web/.next/static ./web/.next/static
COPY --from=builder /app/web/.next/static ./.next/static
COPY --from=builder /app/web/public ./web/public
COPY --from=builder /app/web/public ./public

EXPOSE 3000

CMD ["node", "web/server.js"]
