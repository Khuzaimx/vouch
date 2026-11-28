FROM node:20-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

# Copy configuration files
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY packages/shared ./packages/shared
COPY services ./services

# Install dependencies and build shared + api
RUN pnpm install --frozen-lockfile --filter shared --filter api --filter worker --filter validator
RUN pnpm --filter shared build
RUN pnpm --filter api build

# Set runtime environment
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

WORKDIR /app/services/api
CMD ["node", "dist/index.js"]
