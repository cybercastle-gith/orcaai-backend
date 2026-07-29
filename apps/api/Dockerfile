# =====================================
# Stage 1: Base - Dependencies installer
# =====================================
FROM node:22-alpine AS base

# Instala pnpm globalmente
RUN corepack enable && corepack prepare pnpm@11.18.0 --activate

# Define diretório de trabalho
WORKDIR /app

# Copia arquivos de configuração do workspace
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY .nvmrc tsconfig.base.json ./

# =====================================
# Stage 2: Dependencies - Instala todas as dependências
# =====================================
FROM base AS dependencies

# Copia package.json de todos os workspaces
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/

# Instala todas as dependências (incluindo devDependencies para o build)
RUN pnpm install --frozen-lockfile

# =====================================
# Stage 3: Builder - Build da aplicação
# =====================================
FROM dependencies AS builder

# Copia todo o código fonte
COPY apps/ apps/
COPY packages/ packages/

# Gera Prisma Client. O prisma.config.ts exige DATABASE_URL definida, mas
# `generate` não conecta no banco — qualquer URL sintaticamente válida serve.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" \
    pnpm --filter @orcaai/db generate

# Build de todos os pacotes (shared, core, db, api)
RUN pnpm --filter @orcaai/api... build

# =====================================
# Stage 4: Production Dependencies
# =====================================
FROM base AS prod-deps

# Copia package.json de todos os workspaces
COPY apps/api/package.json apps/api/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
COPY packages/shared/package.json packages/shared/

# Instala apenas dependências de produção
RUN pnpm install --frozen-lockfile --prod

# =====================================
# Stage 5: Runner - Imagem final de produção
# =====================================
FROM node:22-alpine AS runner

# Instala apenas o necessário para executar
RUN apk add --no-cache dumb-init

# Cria usuário não-root
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nodejs

WORKDIR /app

# Copia dependências de produção
COPY --from=prod-deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=prod-deps --chown=nodejs:nodejs /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=prod-deps --chown=nodejs:nodejs /app/packages ./packages

# Copia arquivos de configuração
COPY --chown=nodejs:nodejs package.json pnpm-workspace.yaml ./
COPY --chown=nodejs:nodejs apps/api/package.json ./apps/api/

# Copia código compilado
COPY --from=builder --chown=nodejs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=nodejs:nodejs /app/packages/core/dist ./packages/core/dist
COPY --from=builder --chown=nodejs:nodejs /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=nodejs:nodejs /app/packages/db/dist ./packages/db/dist

# Copia Prisma generated client
COPY --from=builder --chown=nodejs:nodejs /app/packages/db/src/generated ./packages/db/src/generated
COPY --from=builder --chown=nodejs:nodejs /app/packages/db/prisma ./packages/db/prisma

# prisma.config.ts é necessário em runtime: é ele que injeta DATABASE_URL no
# `prisma migrate deploy` executado no boot (o schema.prisma não traz a url)
COPY --chown=nodejs:nodejs packages/db/prisma.config.ts ./packages/db/

# Muda para usuário não-root
USER nodejs

# Expõe a porta da API
EXPOSE 3001

# Variável de ambiente para produção
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => { process.exit(r.statusCode === 200 ? 0 : 1); })"

# Usa dumb-init para lidar com sinais corretamente
ENTRYPOINT ["dumb-init", "--"]

# Comando para iniciar a aplicação
CMD ["node", "apps/api/dist/server.js"]
