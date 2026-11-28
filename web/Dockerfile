FROM node:20-slim AS builder
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared ./packages/shared
COPY web ./web

# Install dependencies
RUN pnpm install --frozen-lockfile --filter shared --filter web
RUN pnpm --filter shared build

WORKDIR /app/web
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:20-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080
ENV HOSTNAME="0.0.0.0"

# Copy standalone build and static assets to both root and subfolder paths
COPY --from=builder /app/web/.next/standalone ./
COPY --from=builder /app/web/.next/static ./web/.next/static
COPY --from=builder /app/web/.next/static ./.next/static
COPY --from=builder /app/web/public ./web/public
COPY --from=builder /app/web/public ./public

EXPOSE 8080

CMD ["node", "web/server.js"]
