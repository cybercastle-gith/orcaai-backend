# OrçaAI

Plataforma SaaS multi-tenant que automatiza a geração de orçamentos via WhatsApp usando IA.
Uma empresa conecta seu número de WhatsApp, o cliente final manda uma mensagem pedindo um
orçamento, a IA interpreta o pedido e devolve uma proposta pronta para aprovação.

> **Estado atual:** ambiente de desenvolvimento funcionando (API + banco + filas provisionadas).
> A lógica de domínio está em construção — veja [O que ainda não existe](#o-que-ainda-não-existe).

---

## Índice

- [Como rodar (5 minutos)](#como-rodar-5-minutos)
- [Como o projeto é organizado](#como-o-projeto-é-organizado)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Scripts](#scripts)
- [Banco de dados](#banco-de-dados)
- [Rotas disponíveis](#rotas-disponíveis)
- [Regras de arquitetura](#regras-de-arquitetura)
- [Quando algo dá errado](#quando-algo-dá-errado)
- [O que ainda não existe](#o-que-ainda-não-existe)
- [Documentação detalhada](#documentação-detalhada)

---

## Como rodar (5 minutos)

**Pré-requisitos:** Node 22+, pnpm 11+, Docker.

```bash
# 1. Instalar dependências
pnpm install

# 2. Criar o .env a partir do exemplo (funciona sem editar nada em dev)
cp .env.example .env

# 3. Subir tudo: Postgres, Redis, API e worker
pnpm dev
```

Pronto. Confira:

- **API** → http://localhost:3001/health
- **Swagger** → http://localhost:3001/api-docs

**Na primeira vez**, o banco está vazio. Aplique as migrations em outro terminal:

```bash
pnpm db:migrate
```

O `pnpm dev` faz, nesta ordem: sobe os containers → gera o Prisma Client → compila os
pacotes internos → inicia API e worker com hot reload. Os ~15 segundos iniciais são isso.

### Node na versão certa

O projeto fixa Node 22 no `.nvmrc`. Se você usa nvm:

```bash
nvm use
```

---

## Como o projeto é organizado

Monorepo pnpm, arquitetura de **monolito modular**: um único processo de API dividido por
domínio, sem microsserviços.

```
apps/
  api/          Servidor Fastify — recebe webhooks e requisições HTTP
    src/
      app.ts         classe App: plugins, rotas, shutdown gracioso
      config.ts      variáveis de ambiente validadas com Zod
      modules/       um diretório por domínio (whatsapp, quotes, billing, tenants)
      plugins/       errorHandler, swagger
  worker/       Consumidor de filas BullMQ — processa jobs pesados fora da API

packages/
  core/         Regra de negócio pura + ports/adapters dos provedores externos
  db/           Prisma: schema, migrations e o client compartilhado
  shared/       Tipos e utilitários usados por mais de um pacote

infra/          docker-compose de desenvolvimento e de produção
docs/           Guias longos (Docker, Prisma)
scripts/        setup.sh
```

### Por que API e worker são separados

Trabalho pesado ou que pode falhar — chamar a IA, enviar mensagem no WhatsApp, cobrar —
não roda dentro da requisição HTTP. A API valida, persiste, **enfileira** e responde.
O worker consome a fila no seu próprio ritmo.

Isso importa na hora de escalar: com jobs rodando dentro da API, subir duas instâncias
faria cada job executar duas vezes. Com BullMQ, a fila garante execução única.

### Fluxo de um webhook do WhatsApp

```
Zapster → POST /webhook → valida assinatura
                        → persiste em webhook_events
                        → enfileira job
                        → responde 200   (tudo isso em menos de 1s)
                                ↓
                        worker consome → IA gera orçamento → responde ao cliente
```

Responder rápido não é preferência: provedores de WhatsApp reenviam o evento se o 200
demorar, e você processa a mesma mensagem duas vezes.

---

## Variáveis de ambiente

Todas ficam num único `.env` **na raiz** do repositório. Copie de `.env.example`.

Em desenvolvimento, o arquivo funciona sem edição — os valores padrão apontam para os
containers locais. Só as integrações externas precisam de credenciais reais, e apenas
quando você for mexer nelas.

### Banco de dados

| Variável | Obrigatória | Padrão | Para que serve |
|---|---|---|---|
| `POSTGRES_USER` | sim | `orcaai` | Usuário criado no container |
| `POSTGRES_PASSWORD` | sim | `orcaai` | Senha do container |
| `POSTGRES_DB` | sim | `orcaai` | Nome do banco |
| `POSTGRES_PORT` | não | `5434` | Porta exposta no host |
| `DATABASE_URL` | sim | — | URL completa que Prisma e API usam |

> **Atenção:** `DATABASE_URL` repete usuário, senha e porta das variáveis acima. Se mudar
> uma, mude a outra — senão o container sobe com uma credencial e a aplicação tenta outra.
>
> A porta é `5434`, e não a 5432 padrão, porque 5432 e 5433 costumam já estar ocupadas por
> outros Postgres na máquina. Conectando no DBeaver, use **5434** ou você vai ver o banco errado.

### Redis

| Variável | Obrigatória | Padrão | Para que serve |
|---|---|---|---|
| `REDIS_PORT` | não | `6379` | Porta exposta no host |
| `REDIS_URL` | sim | — | URL usada pelo BullMQ |

> O Redis **precisa** rodar com `maxmemory-policy noeviction` — já configurado no compose.
> Com eviction ligado, o Redis descarta chaves sob pressão de memória e o BullMQ perde
> jobs silenciosamente, sem erro nenhum.

### API

| Variável | Obrigatória | Padrão | Para que serve |
|---|---|---|---|
| `NODE_ENV` | não | `development` | `development` \| `test` \| `production` |
| `PORT` | não | `3001` | Porta da API |
| `CORS_ORIGINS` | não | `http://localhost:5173` | Origens liberadas, separadas por vírgula |
| `DOCS_ENABLED` | não | ligado fora de produção | Expõe o Swagger em `/api-docs` |

> `PORT` é 3001 porque a 3000 é usada por outro projeto na máquina de desenvolvimento.

### Integrações externas

Ficam vazias no `.env.example`. A API sobe sem elas; só os módulos que dependem de cada
provedor é que vão falhar.

| Variável | Serve para |
|---|---|
| `ZAPSTER_API_URL` | Endpoint da API do Zapster |
| `ZAPSTER_API_TOKEN` | Autenticação no Zapster |
| `ZAPSTER_WEBHOOK_SECRET` | Validar assinatura dos webhooks recebidos |
| `OPENROUTER_API_KEY` | Autenticação no OpenRouter |
| `OPENROUTER_MODEL` | Modelo usado na geração dos orçamentos |
| `ABACATEPAY_API_KEY` | Autenticação no Abacate Pay |
| `ABACATEPAY_WEBHOOK_SECRET` | Validar webhooks de pagamento |
| `STORAGE_BUCKET` | Bucket dos PDFs de orçamento |
| `STORAGE_ACCESS_KEY_ID` | Credencial do storage |
| `STORAGE_SECRET_ACCESS_KEY` | Credencial do storage |
| `STORAGE_ENDPOINT` | Endpoint S3-compatível |

**Nunca comite o `.env`.** Ele está no `.gitignore`. Ao adicionar uma variável nova,
acrescente-a também ao `.env.example` (sem o valor) e a esta tabela.

---

## Scripts

Todos rodam a partir da raiz.

### Dia a dia

| Comando | O que faz |
|---|---|
| `pnpm dev` | Sobe infra, prepara pacotes e inicia API + worker com hot reload |
| `pnpm build` | Compila todos os pacotes |
| `pnpm typecheck` | Checa tipos sem emitir arquivos |
| `pnpm lint` | ESLint em todo o monorepo |

### Banco

| Comando | O que faz |
|---|---|
| `pnpm db:migrate` | Cria e aplica migration a partir do `schema.prisma` |
| `pnpm db:generate` | Regenera o Prisma Client |
| `pnpm packages:build` | Regenera o client e recompila os pacotes internos |

> Depois de mexer no `schema.prisma` com o dev rodando:
> `pnpm db:migrate && pnpm packages:build`

### Infraestrutura

| Comando | O que faz |
|---|---|
| `pnpm infra:dev:up` | Sobe só Postgres + Redis |
| `pnpm infra:dev:down` | Derruba os containers (dados preservados) |
| `pnpm infra:dev:logs` | Segue os logs dos containers |
| `pnpm docker:build` / `docker:up` | Sobe **tudo** containerizado, API inclusive |
| `pnpm docker:clean` | Derruba e **apaga os volumes** — perde os dados do banco |

Há dois compose files com propósitos diferentes: `docker-compose.dev.yml` sobe apenas as
dependências (apps rodam no host, com hot reload) e `docker-compose.yml` containeriza tudo.
Em desenvolvimento você quer o primeiro. Detalhes em [docs/DOCKER.md](docs/DOCKER.md).

---

## Banco de dados

PostgreSQL 17 via Prisma 7. Schema em `packages/db/prisma/schema.prisma`.

| Model | Representa |
|---|---|
| `Account` | A empresa cliente (o tenant) |
| `Customer` | O cliente final que conversa no WhatsApp |
| `Conversation` | Uma thread de conversa |
| `Message` | Mensagem individual da conversa |
| `Quote` / `QuoteItem` | Orçamento gerado e suas linhas |
| `QuoteTemplate` | Modelo reutilizável de orçamento |
| `Charge` | Cobrança (assinatura ou excedente) |
| `WebhookEvent` | Log de eventos recebidos, para idempotência |

### Conectar num cliente gráfico

| Campo | Valor |
|---|---|
| Host | `localhost` |
| Porta | **5434** |
| Database | `orcaai` |
| Usuário / Senha | `orcaai` / `orcaai` |

Ou pelo terminal:

```bash
docker compose --env-file .env -f infra/docker-compose.dev.yml exec postgres psql -U orcaai -d orcaai
```

Exemplos de uso de cada model estão em [docs/PRISMA_GUIA.md](docs/PRISMA_GUIA.md).

---

## Rotas disponíveis

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Health check — retorna `{ status, mode }` |
| `GET` | `/api-docs` | Swagger UI (quando `DOCS_ENABLED`) |
| `GET` | `/api-docs/json` | Especificação OpenAPI |

A documentação do Swagger é gerada a partir do campo `schema` de cada rota — não existe
arquivo de spec para manter à mão. Ao criar uma rota, preencha o `schema` e ela aparece.

---

## Regras de arquitetura

Combinados do time. Quebrá-los compila, mas cria problema mais adiante.

1. **`packages/core` não importa framework.** Nada de Fastify, BullMQ, ioredis ou Prisma
   ali dentro. Regra de negócio não deve saber por qual porta foi chamada. O ESLint
   bloqueia esses imports automaticamente.
2. **Ports/adapters só para provedor externo** — WhatsApp, IA, pagamento, storage. São os
   pontos onde o fornecedor pode mudar. Não abstraia o que não vai trocar.
3. **`migrate deploy` roda apenas na API**, nunca no worker. Dois serviços migrando o mesmo
   banco simultaneamente corrompem o estado das migrations.
4. **Webhook: valida, persiste, enfileira, responde 200 em menos de 1s.** Processamento
   pesado vai para o worker.
5. **Redis sempre com `noeviction`.**

---

## Quando algo dá errado

### `EADDRINUSE: address already in use`

Sobrou um processo de uma execução anterior segurando a porta:

```bash
ss -lntp | grep :3001    # mostra o PID
kill <PID>
```

O `tsx watch` não se recupera sozinho disso — reinicie o `pnpm dev` depois de liberar.

### `does not provide an export named 'PrismaClient'`

O Prisma Client compilado está desatualizado em relação ao schema:

```bash
rm -rf packages/db/dist && pnpm packages:build
```

Acontece quando o schema muda sem que os pacotes internos sejam recompilados. O `pnpm dev`
já faz isso no boot, mas um dev já em execução não percebe a mudança.

### O banco não tem as tabelas

```bash
pnpm db:migrate
```

### Conectei no banco e as tabelas são de outro projeto

Porta errada. O nosso é o **5434**.

### `required variable POSTGRES_USER is missing a value`

Falta o `.env` na raiz: `cp .env.example .env`.

---

## O que ainda não existe

Sendo direto, para ninguém perder tempo procurando:

- **O worker está vazio.** Sobe, conecta, não processa job nenhum.
- **Nenhum módulo de domínio implementado.** Os diretórios em `apps/api/src/modules/`
  existem, mas sem rotas — só `/health` responde.
- **Sem autenticação.** Nenhuma rota é protegida.
- **Sem testes.** Não há runner configurado.
- **Sem CI e sem deploy.** Não há `.github/workflows/` nem ambiente de staging.
- **Sem monitoramento.**

---

## Documentação detalhada

| Documento | Conteúdo |
|---|---|
| [docs/README.md](docs/README.md) | Visão completa: instalação passo a passo, estrutura, convenções |
| [docs/DOCKER.md](docs/DOCKER.md) | Containerização, Dockerfiles, troubleshooting de Docker |
| [docs/PRISMA_GUIA.md](docs/PRISMA_GUIA.md) | Como usar cada model do Prisma na prática |
