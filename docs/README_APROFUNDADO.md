# OrçaAI 🤖💼

> Plataforma de geração de orçamentos automatizados via WhatsApp com Inteligência Artificial

OrçaAI é uma solução SaaS multi-tenant que permite empresas automatizarem o processo de criação e envio de orçamentos através do WhatsApp, utilizando IA para interpretar solicitações de clientes e gerar propostas personalizadas.

## 🚀 Tecnologias

### Core

- **Node.js** 22+ (LTS)
- **TypeScript** 6.0
- **pnpm** 11.18+ (gerenciador de pacotes)

### Backend

- **Fastify** - Framework web rápido e eficiente
- **Prisma** - ORM moderno para PostgreSQL
- **BullMQ** - Sistema de filas com Redis
- **Zod** - Validação de schemas

### Infraestrutura

- **PostgreSQL** 17 - Banco de dados principal
- **Redis** 7 - Cache e sistema de filas
- **Docker Compose** - Orquestração de containers

### Integrações

- **WhatsApp Providers** - Z-API / Zapster
- **Abacate Pay** - Gateway de pagamento

## 📋 Pré-requisitos

- Node.js >= 22
- pnpm >= 11.18 (ou npm/yarn como alternativa)
- Docker e Docker Compose
- Git

### Instalando o pnpm

Se você não tem o pnpm instalado, escolha uma das opções:

#### Opção 1: Via npm (recomendado)

```bash
npm install -g pnpm
```

#### Opção 2: Via script oficial

```bash
# Linux/macOS
curl -fsSL https://get.pnpm.io/install.sh | sh -

# Windows (PowerShell)
iwr https://get.pnpm.io/install.ps1 -useb | iex
```

#### Opção 3: Via Homebrew (macOS)

```bash
brew install pnpm
```

#### Verificar instalação

```bash
pnpm --version
# Deve mostrar: 11.18.0 ou superior
```

### Alternativa: Usar npm ou yarn

Se preferir **não instalar o pnpm**, você pode usar npm ou yarn, mas precisará ajustar os comandos:

| Comando pnpm                    | Equivalente npm                       | Equivalente yarn                 |
| ------------------------------- | ------------------------------------- | -------------------------------- |
| `pnpm install`                  | `npm install`                         | `yarn install`                   |
| `pnpm dev`                      | `npm run dev`                         | `yarn dev`                       |
| `pnpm build`                    | `npm run build`                       | `yarn build`                     |
| `pnpm --filter @orcaai/api dev` | `npm run dev --workspace=@orcaai/api` | `yarn workspace @orcaai/api dev` |

⚠️ **Nota:** O projeto foi otimizado para pnpm. Usar npm ou yarn pode resultar em diferenças no comportamento das dependências e tempos de instalação mais lentos.

## 🏗️ Arquitetura

O projeto segue uma arquitetura de **monorepo** organizada em:

```
orcaai/
├── apps/              # Aplicações
│   ├── api/          # API REST (Fastify)
│   └── worker/       # Processador de filas (BullMQ)
├── packages/         # Pacotes compartilhados
│   ├── core/        # Lógica de negócio (domain)
│   ├── db/          # Prisma client e migrations
│   └── shared/      # Utilitários compartilhados
└── infra/           # Infraestrutura (docker-compose)
```

### Fluxo de Dados

```
WhatsApp → Webhook → API → Queue (Redis) → Worker → AI → Database → PDF → WhatsApp
```

## 📦 Instalação

### Opção 1: Setup Automático (Recomendado) 🚀

Execute o script de setup que automatiza todo o processo:

```bash
# Clonar o repositório
git clone <url-do-repositorio>
cd orcaai

# Executar script de setup
chmod +x scripts/setup.sh
./scripts/setup.sh
```

O script irá:
✅ Verificar pré-requisitos (Node.js, pnpm, Docker)
✅ Instalar dependências
✅ Criar arquivo `.env` a partir do `.env.example`
✅ Iniciar infraestrutura Docker (PostgreSQL + Redis)
✅ Gerar Prisma Client
✅ Executar migrations
✅ Build dos pacotes

### Opção 2: Setup Manual

#### 1. Clonar o repositório

```bash
git clone <url-do-repositorio>
cd orcaai
```

#### 2. Instalar dependências

```bash
pnpm install
```

#### 3. Configurar variáveis de ambiente

Crie um arquivo `.env` na raiz do projeto:

```bash
cp .env.example .env
```

Edite o `.env` com suas configurações:

```env
# Node
NODE_ENV=development

# API
PORT=3001
CORS_ORIGINS=http://localhost:5173
DOCS_ENABLED=true

# Database
POSTGRES_USER=orcaai
POSTGRES_PASSWORD=sua_senha_segura
POSTGRES_DB=orcaai
POSTGRES_PORT=5434
DATABASE_URL=postgresql://orcaai:sua_senha_segura@localhost:5434/orcaai?schema=public

# Redis
REDIS_PORT=6379
REDIS_URL=redis://localhost:6379
```

#### 4. Iniciar infraestrutura

```bash
pnpm infra:up
```

Isso iniciará PostgreSQL e Redis via Docker.

#### 5. Executar migrations

```bash
pnpm db:migrate
```

#### 6. Gerar Prisma Client

```bash
pnpm db:generate
```

#### 7. Build dos pacotes

```bash
pnpm build
```

## 🎯 Scripts Disponíveis

### Desenvolvimento Local (Apps no host + Infra no Docker)

```bash
# Inicia infraestrutura e aplicações localmente
pnpm dev

# Build de todos os pacotes
pnpm build

# Type checking
pnpm typecheck

# Lint
pnpm lint
```

### Infraestrutura de Desenvolvimento (apenas PostgreSQL + Redis)

```bash
# Subir containers de infraestrutura
pnpm infra:dev:up
# ou simplesmente
pnpm infra:up

# Parar containers
pnpm infra:dev:down
# ou
pnpm infra:down

# Ver logs dos containers
pnpm infra:dev:logs
# ou
pnpm infra:logs
```

### 🐳 Docker Completo (Infraestrutura + Aplicações containerizadas)

```bash
# Build das imagens Docker
pnpm docker:build

# Subir toda a stack (PostgreSQL + Redis + API + Worker)
pnpm docker:up

# Parar todos os containers
pnpm docker:down

# Ver logs de todos os containers
pnpm docker:logs

# Rebuild e restart completo
pnpm docker:restart

# Limpar tudo (containers, volumes, networks)
pnpm docker:clean
```

### Banco de Dados

```bash
# Executar migrations
pnpm db:migrate

# Gerar Prisma Client
pnpm db:generate

# Deploy migrations (produção)
pnpm --filter @orcaai/api migrate:deploy
```

### Apps individuais

```bash
# API
pnpm --filter @orcaai/api dev
pnpm --filter @orcaai/api build
pnpm --filter @orcaai/api start

# Worker
pnpm --filter @orcaai/worker dev
pnpm --filter @orcaai/worker build
pnpm --filter @orcaai/worker start
```

## 🗂️ Estrutura do Projeto

### `/apps/api` - API REST

API principal do sistema com:

- **Health check** endpoint (`/health`)
- **Swagger UI** - Documentação interativa em `/api-docs`
- **Plugins**: CORS, Helmet, Error Handler
- **Graceful Shutdown** para conexões de banco

**Endpoints principais:**

- `GET /health` - Status da API
- `GET /api-docs` - Documentação Swagger

### `/apps/worker` - Worker de Filas

Processador de jobs assíncronos com BullMQ para:

- Processamento de webhooks do WhatsApp
- Geração de orçamentos com IA
- Envio de mensagens
- Geração de PDFs

### `/packages/core` - Lógica de Negócio

Camada de domínio pura, **sem dependências de framework** (Hexagonal Architecture):

- Casos de uso
- Entidades de domínio
- Regras de negócio
- Ports/Interfaces

### `/packages/db` - Banco de Dados

Gerenciamento de dados com Prisma:

- Schema do banco
- Migrations
- Client gerado
- Adapter para PostgreSQL

### `/packages/shared` - Compartilhado

Utilitários e tipos compartilhados entre todos os pacotes.

## 🗄️ Esquema do Banco de Dados

### Entidades Principais

#### **ACCOUNT**

Conta unificada (usuário + empresa + instância WhatsApp)

- Informações de cadastro (email, senha, documento)
- Configurações de plano (TRIAL, BÁSICO, PRO, PREMIUM)
- Status (ONBOARDING, ACTIVE, BLOCKED)
- Integração WhatsApp (Z-API ou Zapster)
- Configurações de IA (system prompt, limite de custo)

#### **CUSTOMER**

Clientes de cada conta

- Dados de contato (telefone, email)
- Informações para orçamento (documento, endereço)

#### **CONVERSATION**

Conversas WhatsApp entre cliente e IA

- Status (OPEN, WAITING_APPROVAL, HUMAN, CLOSED)
- Medição de custos de IA
- Histórico de mensagens

#### **MESSAGE**

Mensagens das conversas

- Direção (IN/OUT)
- Remetente (CUSTOMER, AI, OWNER)
- Rastreamento de tokens e custos

#### **QUOTE** (Orçamento)

Orçamentos gerados

- Status (CRIADO, AGUARDANDO_APROVACAO, ENVIADO, ACEITO, RECUSADO)
- Snapshot dos dados do cliente
- Total e itens
- URL do PDF gerado

#### **QUOTE_ITEM**

Itens dos orçamentos

- Descrição, quantidade, preço unitário
- Total da linha

#### **QUOTE_TEMPLATE**

Templates de orçamento customizáveis

- Layout (header, footer, logo)
- Regras de seleção por IA
- Campos extras personalizados

#### **CHARGE**

Cobranças

- Tipo (SUBSCRIPTION, OVERAGE)
- Status (PENDING, PAID, EXPIRED)
- Integração com Abacate Pay (PIX)

#### **WEBHOOK_EVENT**

Log de eventos de webhooks

- Fonte (ZAPI, ABACATE)
- Payload e status de processamento
- Idempotência por external_event_id

### Diagrama ER

Veja o arquivo `esquema_banco` na raiz do projeto para o diagrama completo em formato Mermaid.

## 🔒 Segurança

- **Helmet** - Headers de segurança HTTP
- **CORS** configurável por ambiente
- **Validação** de entrada com Zod
- **Rate limiting** (a implementar)
- **Autenticação JWT** (a implementar)

## 🛠️ Desenvolvimento

### Adicionar nova dependência

```bash
# No workspace root
pnpm add <pacote> -w

# Em um package específico
pnpm --filter @orcaai/api add <pacote>
```

### Criar nova migration

```bash
pnpm --filter @orcaai/db exec prisma migrate dev --name nome_da_migration
```

### Debug

A API e o Worker utilizam `tsx watch` para hot reload durante o desenvolvimento.

Logs estruturados com Pino (via Fastify):

```typescript
app.log.info({ ... }, 'mensagem');
app.log.error({ err: error }, 'mensagem de erro');
```

## 📝 Convenções

### Código

- **ESLint** + **Prettier** configurados
- Imports restritos em `packages/core` (sem framework)
- TypeScript strict mode
- Verbatim module syntax
- No unchecked indexed access

### Commits

- Mensagens claras e descritivas
- Prefixos: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`

## 🐳 Docker

### Arquitetura Docker

O projeto possui **dois cenários de uso** com Docker:

#### 1️⃣ **Desenvolvimento Local** (Recomendado para dev)

- **Infraestrutura containerizada**: PostgreSQL + Redis
- **Aplicações no host**: API e Worker rodando com `pnpm dev`
- **Vantagens**: Hot reload, debugging fácil, desenvolvimento rápido

```bash
# Usar docker-compose.dev.yml
pnpm infra:dev:up
pnpm dev
```

#### 2️⃣ **Produção / Staging** (Tudo containerizado)

- **Infraestrutura + Aplicações**: Tudo em containers
- **Vantagens**: Ambiente consistente, fácil deploy, isolamento completo

```bash
# Usar docker-compose.yml
pnpm docker:build
pnpm docker:up
```

### Estrutura dos Dockerfiles

Ambos Dockerfiles (API e Worker) utilizam **multi-stage builds** para otimização:

```
┌─────────────────────────────────────────────────┐
│ Stage 1: BASE                                   │
│ → Node 22 Alpine + pnpm                        │
└─────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────┐
│ Stage 2: DEPENDENCIES                           │
│ → Instala todas as deps (dev + prod)           │
└─────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────┐
│ Stage 3: BUILDER                                │
│ → Build TypeScript + Gera Prisma Client        │
└─────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────┐
│ Stage 4: PROD-DEPS                              │
│ → Instala apenas deps de produção              │
└─────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────┐
│ Stage 5: RUNNER (Imagem final)                  │
│ → Node Alpine + dumb-init                      │
│ → Usuário não-root (nodejs:nodejs)             │
│ → Apenas código compilado + deps prod          │
│ → Health checks configurados                   │
└─────────────────────────────────────────────────┘
```

### Otimizações Implementadas

✅ **Multi-stage build** - Imagem final ~200MB (vs ~1.5GB sem otimização)
✅ **Layer caching** - Dependencies instaladas antes do código fonte
✅ **Alpine Linux** - Base image mínima
✅ **Non-root user** - Segurança (nodejs:nodejs)
✅ **dumb-init** - Gerenciamento correto de sinais (SIGTERM/SIGINT)
✅ **Health checks** - Monitoramento automático de containers
✅ **.dockerignore** - Build mais rápido e limpo
✅ **Production-only deps** - Imagem final sem devDependencies

### Configuração de Rede

Os containers se comunicam através da rede `orcaai-network`:

```
┌──────────────────────────────────────┐
│         orcaai-network               │
│                                      │
│  ┌──────────┐    ┌──────────┐       │
│  │   API    │───→│ Postgres │       │
│  │  :3001   │    │  :5432   │       │
│  └──────────┘    └──────────┘       │
│       │                              │
│       │          ┌──────────┐        │
│       └─────────→│  Redis   │        │
│                  │  :6379   │        │
│  ┌──────────┐    └──────────┘        │
│  │  Worker  │───→      ↑             │
│  │          │──────────┘             │
│  └──────────┘                        │
└──────────────────────────────────────┘
```

### Volumes Persistentes

```yaml
volumes:
  postgres-data: # Dados do PostgreSQL
  redis-data: # Dados do Redis (AOF)
```

### Variáveis de Ambiente

O `docker-compose.yml` utiliza variáveis do arquivo `.env`:

```env
# Banco de dados (dentro do container)
DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}

# Redis (dentro do container)
REDIS_URL=redis://redis:6379
```

**Importante**: Note que usamos `postgres` e `redis` como hostnames (service names), não `localhost`.

### Comandos Úteis

```bash
# Ver status dos containers
docker compose -f infra/docker-compose.yml ps

# Acessar shell de um container
docker exec -it orcaai-api sh

# Ver logs de um serviço específico
docker compose -f infra/docker-compose.yml logs -f api

# Rebuild apenas um serviço
docker compose -f infra/docker-compose.yml build api

# Restart de um serviço específico
docker compose -f infra/docker-compose.yml restart worker

# Executar comando dentro do container
docker exec -it orcaai-api node -v
```

### Troubleshooting Docker

#### Container não inicia

```bash
# Ver logs detalhados
docker compose -f infra/docker-compose.yml logs api

# Ver eventos
docker compose -f infra/docker-compose.yml events
```

#### Rebuild from scratch

```bash
# Limpar tudo e reconstruir
pnpm docker:clean
pnpm docker:build --no-cache
pnpm docker:up
```

#### Problemas com Prisma Client

```bash
# Regenerar Prisma Client dentro do container
docker exec -it orcaai-api sh -c "cd packages/db && npx prisma generate"
```

## 🚀 Deploy

### Opção 1: Docker Compose (Recomendado)

```bash
# 1. Build das imagens
pnpm docker:build

# 2. Subir toda a stack
pnpm docker:up

# 3. Verificar se está rodando
curl http://localhost:3001/health
```

### Opção 2: Build Manual (sem Docker)

```bash
# Build de produção
NODE_ENV=production pnpm build

# Executar migrations em produção
pnpm --filter @orcaai/api migrate:deploy

# Iniciar aplicação
NODE_ENV=production pnpm --filter @orcaai/api start &
NODE_ENV=production pnpm --filter @orcaai/worker start &
```

### Opção 3: Kubernetes / Cloud

Os Dockerfiles estão prontos para deploy em:

- **Kubernetes** (deploy.yaml com Deployment + Service)
- **AWS ECS / Fargate**
- **Google Cloud Run**
- **Azure Container Instances**
- **Railway / Render / Fly.io**

## 📊 Monitoramento

### Health Check

```bash
curl http://localhost:3001/health
```

Resposta:

```json
{
  "status": "ok",
  "mode": "development"
}
```

### Logs do Docker

```bash
pnpm infra:logs
```

## 🤝 Contribuindo

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/nova-feature`)
3. Commit suas mudanças (`git commit -m 'feat: adiciona nova feature'`)
4. Push para a branch (`git push origin feature/nova-feature`)
5. Abra um Pull Request

## 📁 Arquivos Docker Criados

Este projeto inclui uma estrutura completa de containerização:

```
orcaai/
├── .dockerignore                      # Otimiza build do Docker
├── .env.example                       # Variáveis de ambiente
├── apps/
│   ├── api/
│   │   └── Dockerfile                # Multi-stage build da API
│   └── worker/
│       └── Dockerfile                # Multi-stage build do Worker
├── infra/
│   ├── docker-compose.yml            # Produção (tudo containerizado)
│   └── docker-compose.dev.yml        # Desenvolvimento (apenas infra)
└── scripts/
    └── setup.sh                      # Setup automático do projeto
```

### Características dos Dockerfiles

- ✅ **Multi-stage builds** (5 stages: base, deps, builder, prod-deps, runner)
- ✅ **Otimização de layers** (cache de dependências)
- ✅ **Imagens Alpine** (~200MB finais vs ~1.5GB sem otimização)
- ✅ **Segurança** (usuário não-root, dumb-init)
- ✅ **Health checks** automáticos
- ✅ **Production-ready** (apenas deps de produção na imagem final)

## 📄 Licença

Este projeto é privado e proprietário.

## 🆘 Suporte

Para dúvidas ou problemas:

- Abra uma issue no repositório
- Entre em contato com a equipe de desenvolvimento

---

**OrçaAI** - Automatizando orçamentos com inteligência 🚀
