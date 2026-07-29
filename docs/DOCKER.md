# 🐳 Docker - Guia Completo

Este documento contém informações detalhadas sobre a containerização do OrçaAI.

## 📋 Índice

1. [Visão Geral](#visão-geral)
2. [Arquitetura](#arquitetura)
3. [Dockerfiles](#dockerfiles)
4. [Docker Compose](#docker-compose)
5. [Comandos Úteis](#comandos-úteis)
6. [Troubleshooting](#troubleshooting)
7. [Otimizações](#otimizações)
8. [Deploy em Produção](#deploy-em-produção)

## 🎯 Visão Geral

O projeto OrçaAI possui **duas configurações de Docker**:

### 1. Desenvolvimento (`docker-compose.dev.yml`)

**Uso:** Desenvolvimento local

- **Containers:** PostgreSQL + Redis
- **Apps:** Rodam no host com `pnpm dev` (hot reload)
- **Vantagem:** Desenvolvimento rápido com hot reload

```bash
pnpm infra:dev:up
pnpm dev
```

### 2. Produção (`docker-compose.yml`)

**Uso:** Staging, Produção, CI/CD

- **Containers:** PostgreSQL + Redis + API + Worker
- **Apps:** Tudo containerizado
- **Vantagem:** Ambiente 100% reproduzível

```bash
pnpm docker:build
pnpm docker:up
```

## 🏗️ Arquitetura

### Diagrama de Rede

```
┌─────────────────────────────────────────────────────┐
│               orcaai-network (bridge)               │
│                                                     │
│  ┌──────────────┐                                  │
│  │   API        │                                  │
│  │ :3001        │                                  │
│  └──────┬───────┘                                  │
│         │                                          │
│         │   ┌──────────────┐   ┌──────────────┐   │
│         ├──→│  PostgreSQL  │   │    Redis     │   │
│         │   │  :5432       │   │   :6379      │   │
│         │   └──────────────┘   └──────────────┘   │
│         │          ↑                   ↑           │
│  ┌──────┴───────┐  │                   │           │
│  │   Worker     │──┘                   │           │
│  │              │──────────────────────┘           │
│  └──────────────┘                                  │
└─────────────────────────────────────────────────────┘
```

### Comunicação entre Containers

| De     | Para       | Protocolo | Endpoint         |
| ------ | ---------- | --------- | ---------------- |
| API    | PostgreSQL | TCP       | `postgres:5432`  |
| API    | Redis      | TCP       | `redis:6379`     |
| Worker | PostgreSQL | TCP       | `postgres:5432`  |
| Worker | Redis      | TCP       | `redis:6379`     |
| Host   | API        | HTTP      | `localhost:3001` |

**Importante:** Dentro dos containers, use os **service names** (`postgres`, `redis`), não `localhost`.

## 📦 Dockerfiles

### Estrutura Multi-Stage

Ambos Dockerfiles (API e Worker) seguem a mesma estrutura de 5 estágios:

```dockerfile
┌─────────────────────────────────────────┐
│ Stage 1: BASE                           │
│ - Node 22 Alpine                        │
│ - pnpm 11.18                            │
│ - Workspace configuration               │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Stage 2: DEPENDENCIES                   │
│ - Copia todos os package.json           │
│ - pnpm install (dev + prod)             │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Stage 3: BUILDER                        │
│ - Copia código fonte completo           │
│ - Gera Prisma Client                    │
│ - Build TypeScript de todos pacotes    │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Stage 4: PROD-DEPS                      │
│ - Copia package.json novamente          │
│ - pnpm install --prod (apenas prod)     │
└─────────────────────────────────────────┘
                 ↓
┌─────────────────────────────────────────┐
│ Stage 5: RUNNER (Imagem final)          │
│ - Node 22 Alpine + dumb-init            │
│ - Usuário não-root (nodejs:nodejs)      │
│ - Copia apenas:                         │
│   • Deps de produção                    │
│   • Código compilado (dist/)            │
│   • Prisma Client gerado                │
│ - Health checks                         │
│ - 🎯 Tamanho: ~200MB                    │
└─────────────────────────────────────────┘
```

### Por que Multi-Stage?

| Sem Multi-Stage               | Com Multi-Stage            |
| ----------------------------- | -------------------------- |
| ~1.5GB                        | ~200MB                     |
| Inclui devDependencies        | Apenas produção            |
| Inclui código fonte TS        | Apenas código compilado JS |
| Build tools (TypeScript, etc) | Sem build tools            |
| node_modules completo         | node_modules otimizado     |

## 🔧 Docker Compose

### Configuração de Desenvolvimento (`docker-compose.dev.yml`)

```yaml
services:
  postgres:
    image: postgres:17-alpine
    ports:
      - '5434:5432' # Evita conflito com Postgres local
    healthcheck:
      test: pg_isready
      interval: 5s

  redis:
    image: redis:7-alpine
    command: --maxmemory-policy noeviction # BullMQ requirement
    ports:
      - '6379:6379'
    healthcheck:
      test: redis-cli ping
      interval: 5s
```

### Configuração de Produção (`docker-compose.yml`)

```yaml
services:
  postgres: { ... }
  redis: { ... }

  api:
    build:
      context: ..
      dockerfile: apps/api/Dockerfile
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
    environment:
      DATABASE_URL: postgresql://user:pass@postgres:5432/db
      REDIS_URL: redis://redis:6379

  worker:
    build:
      context: ..
      dockerfile: apps/worker/Dockerfile
    depends_on:
      postgres: { condition: service_healthy }
      redis: { condition: service_healthy }
      api: { condition: service_started }
```

### Variáveis de Ambiente

#### Desenvolvimento Local (host → containers)

```env
DATABASE_URL=postgresql://user:pass@localhost:5434/db
REDIS_URL=redis://localhost:6379
```

#### Containers (container → container)

```env
DATABASE_URL=postgresql://user:pass@postgres:5432/db
REDIS_URL=redis://redis:6379
```

## 🚀 Comandos Úteis

### Build & Deploy

```bash
# Build todas as imagens
pnpm docker:build

# Build sem cache (forçar rebuild)
pnpm docker:build --no-cache

# Build apenas um serviço
docker compose -f infra/docker-compose.yml build api

# Subir todos os serviços
pnpm docker:up

# Subir em foreground (ver logs direto)
docker compose -f infra/docker-compose.yml up

# Subir apenas um serviço
docker compose -f infra/docker-compose.yml up api
```

### Logs & Monitoramento

```bash
# Ver logs de todos os serviços
pnpm docker:logs

# Ver logs de um serviço específico
docker compose -f infra/docker-compose.yml logs -f api

# Ver logs com timestamps
docker compose -f infra/docker-compose.yml logs -f --timestamps api

# Ver últimas 100 linhas
docker compose -f infra/docker-compose.yml logs --tail=100 api
```

### Execução & Debug

```bash
# Acessar shell de um container
docker exec -it orcaai-api sh

# Executar comando em um container
docker exec -it orcaai-api node -v
docker exec -it orcaai-api pnpm -v

# Ver processos rodando
docker compose -f infra/docker-compose.yml top

# Ver uso de recursos
docker stats orcaai-api orcaai-worker

# Inspecionar container
docker inspect orcaai-api
```

### Gerenciamento

```bash
# Restart de um serviço
docker compose -f infra/docker-compose.yml restart api

# Parar tudo
pnpm docker:down

# Parar e remover volumes (CUIDADO: apaga dados!)
pnpm docker:clean

# Ver status dos serviços
docker compose -f infra/docker-compose.yml ps

# Remover containers parados
docker compose -f infra/docker-compose.yml rm
```

### Banco de Dados

```bash
# Acessar PostgreSQL via psql
docker exec -it orcaai-postgres psql -U orcaai -d orcaai

# Executar query SQL
docker exec -it orcaai-postgres psql -U orcaai -d orcaai -c "SELECT * FROM tenants;"

# Backup do banco
docker exec orcaai-postgres pg_dump -U orcaai orcaai > backup.sql

# Restore do banco
cat backup.sql | docker exec -i orcaai-postgres psql -U orcaai -d orcaai

# Ver tabelas
docker exec -it orcaai-postgres psql -U orcaai -d orcaai -c "\dt"
```

### Redis

```bash
# Acessar Redis CLI
docker exec -it orcaai-redis redis-cli

# Ver keys
docker exec -it orcaai-redis redis-cli KEYS "*"

# Ver filas do BullMQ
docker exec -it orcaai-redis redis-cli KEYS "bull:*"

# Limpar todas as keys (CUIDADO!)
docker exec -it orcaai-redis redis-cli FLUSHALL
```

## 🔍 Troubleshooting

### Container não inicia

```bash
# Ver logs detalhados
docker compose -f infra/docker-compose.yml logs api

# Ver eventos do Docker
docker events --filter container=orcaai-api

# Ver motivo da falha
docker inspect orcaai-api --format='{{.State.Status}}'
docker inspect orcaai-api --format='{{.State.Error}}'
```

### Health check falha

```bash
# Testar health check manualmente
docker exec orcaai-api sh -c "curl -f http://localhost:3001/health || exit 1"

# Ver histórico de health checks
docker inspect orcaai-api --format='{{json .State.Health}}' | jq
```

### Problemas de rede

```bash
# Listar redes
docker network ls

# Inspecionar rede
docker network inspect orcaai-network

# Testar conectividade entre containers
docker exec orcaai-api ping postgres
docker exec orcaai-api nc -zv postgres 5432
docker exec orcaai-api nc -zv redis 6379
```

### Prisma Client não encontrado

```bash
# Regenerar Prisma Client dentro do container
docker exec -it orcaai-api sh -c "cd packages/db && npx prisma generate"

# Verificar se foi gerado
docker exec -it orcaai-api ls -la packages/db/src/generated
```

### Build falha

```bash
# Limpar build cache do Docker
docker builder prune

# Rebuild from scratch
docker compose -f infra/docker-compose.yml build --no-cache

# Ver build detalhado
docker compose -f infra/docker-compose.yml build --progress=plain
```

### Problemas de permissão

```bash
# Verificar usuário dentro do container
docker exec orcaai-api whoami
docker exec orcaai-api id

# Verificar permissões de arquivos
docker exec orcaai-api ls -la /app
```

## ⚡ Otimizações

### 1. Layer Caching

```dockerfile
# ❌ Ruim - Invalida cache a cada mudança de código
COPY . .
RUN pnpm install

# ✅ Bom - Cache de dependências separado
COPY package.json pnpm-lock.yaml ./
RUN pnpm install
COPY . .
```

### 2. .dockerignore

```
node_modules
dist
.git
*.log
```

**Impacto:** Build 5-10x mais rápido

### 3. Multi-Stage Build

**Antes:** ~1.5GB
**Depois:** ~200MB
**Economia:** 87%

### 4. Alpine Linux

```dockerfile
# ❌ Node padrão: ~900MB
FROM node:22

# ✅ Node Alpine: ~170MB
FROM node:22-alpine
```

### 5. Production Dependencies Only

```dockerfile
# Stage final apenas com deps de produção
RUN pnpm install --prod
```

**Economia:** ~40% do tamanho de node_modules

## 🌐 Deploy em Produção

### Docker Hub

```bash
# Tag da imagem
docker tag orcaai-api:latest seunome/orcaai-api:v1.0.0

# Push para Docker Hub
docker push seunome/orcaai-api:v1.0.0

# Pull em produção
docker pull seunome/orcaai-api:v1.0.0
```

### AWS ECS

```bash
# Login no ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.us-east-1.amazonaws.com

# Tag para ECR
docker tag orcaai-api:latest <account>.dkr.ecr.us-east-1.amazonaws.com/orcaai-api:latest

# Push para ECR
docker push <account>.dkr.ecr.us-east-1.amazonaws.com/orcaai-api:latest
```

### Google Cloud Run

```bash
# Build e push
gcloud builds submit --tag gcr.io/PROJECT_ID/orcaai-api

# Deploy
gcloud run deploy orcaai-api \
  --image gcr.io/PROJECT_ID/orcaai-api \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated
```

### Kubernetes

Exemplo de deployment:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orcaai-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: orcaai-api
  template:
    metadata:
      labels:
        app: orcaai-api
    spec:
      containers:
        - name: api
          image: seunome/orcaai-api:v1.0.0
          ports:
            - containerPort: 3001
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: orcaai-secrets
                  key: database-url
          livenessProbe:
            httpGet:
              path: /health
              port: 3001
            initialDelaySeconds: 10
            periodSeconds: 30
```

### Docker Swarm

```bash
# Iniciar swarm
docker swarm init

# Deploy stack
docker stack deploy -c infra/docker-compose.yml orcaai

# Ver serviços
docker service ls

# Escalar serviços
docker service scale orcaai_api=3 orcaai_worker=2
```

## 📊 Métricas de Performance

### Tamanhos das Imagens

| Imagem               | Tamanho | Layers |
| -------------------- | ------- | ------ |
| orcaai-api:latest    | ~200MB  | 15     |
| orcaai-worker:latest | ~195MB  | 14     |
| postgres:17-alpine   | ~230MB  | 8      |
| redis:7-alpine       | ~32MB   | 6      |

### Tempo de Build

| Build  | Tempo (com cache) | Tempo (sem cache) |
| ------ | ----------------- | ----------------- |
| API    | ~30s              | ~3min             |
| Worker | ~25s              | ~2.5min           |

### Consumo de Recursos (por container)

| Container  | CPU | RAM    | Disco  |
| ---------- | --- | ------ | ------ |
| API        | ~5% | ~150MB | -      |
| Worker     | ~3% | ~100MB | -      |
| PostgreSQL | ~2% | ~50MB  | ~100MB |
| Redis      | ~1% | ~10MB  | ~20MB  |

---

**OrçaAI** - Containerização completa e otimizada 🐳
