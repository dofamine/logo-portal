FROM node:24-bookworm-slim AS base
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build

COPY package.json package-lock.json ./
RUN npm ci

COPY nest-cli.json tsconfig.json tsconfig.build.json prisma7.config.ts ./
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY src ./src
RUN ./node_modules/.bin/prisma generate --config prisma7.config.ts \
    && npm run build \
    && npm prune --omit=dev

FROM base AS server

ENV NODE_ENV=production

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY prisma7.config.ts ./
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma/migrations ./prisma/migrations

RUN install -d -o node -g node /app/var/mail /app/var/template-documents

USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
