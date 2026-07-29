#!/bin/bash

# =====================================
# OrçaAI - Script de Setup Inicial
# =====================================

set -e

echo "🚀 Iniciando setup do OrçaAI..."
echo ""

# Cores para output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Função para printar mensagens coloridas
print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Verificar Node.js
print_info "Verificando Node.js..."
if ! command -v node &> /dev/null; then
    print_error "Node.js não encontrado! Instale Node.js 22 ou superior."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 22 ]; then
    print_error "Node.js versão 22 ou superior é necessária. Você tem: $(node -v)"
    exit 1
fi
print_success "Node.js $(node -v) detectado"

# Verificar/Instalar pnpm
print_info "Verificando pnpm..."
if ! command -v pnpm &> /dev/null; then
    print_warning "pnpm não encontrado. Instalando..."
    npm install -g pnpm
    print_success "pnpm instalado com sucesso"
else
    print_success "pnpm $(pnpm -v) detectado"
fi

# Verificar Docker
print_info "Verificando Docker..."
if ! command -v docker &> /dev/null; then
    print_error "Docker não encontrado! Instale Docker Desktop ou Docker Engine."
    exit 1
fi
print_success "Docker $(docker -v | cut -d' ' -f3 | tr -d ',') detectado"

# Verificar Docker Compose
print_info "Verificando Docker Compose..."
if ! docker compose version &> /dev/null; then
    print_error "Docker Compose não encontrado!"
    exit 1
fi
print_success "Docker Compose detectado"

# Copiar .env.example para .env se não existir
print_info "Configurando variáveis de ambiente..."
if [ ! -f .env ]; then
    cp .env.example .env
    print_success "Arquivo .env criado a partir do .env.example"
    print_warning "IMPORTANTE: Edite o arquivo .env com suas configurações!"
else
    print_info "Arquivo .env já existe"
fi

# Instalar dependências
print_info "Instalando dependências..."
pnpm install
print_success "Dependências instaladas"

# Subir infraestrutura Docker
print_info "Iniciando infraestrutura (PostgreSQL + Redis)..."
pnpm infra:dev:up
print_success "Infraestrutura iniciada"

# Aguardar PostgreSQL estar pronto
print_info "Aguardando PostgreSQL ficar pronto..."
sleep 5

# Gerar Prisma Client
print_info "Gerando Prisma Client..."
pnpm db:generate
print_success "Prisma Client gerado"

# Executar migrations
print_info "Executando migrations do banco de dados..."
pnpm db:migrate
print_success "Migrations executadas"

# Build dos pacotes
print_info "Compilando pacotes..."
pnpm build
print_success "Build concluído"

echo ""
print_success "Setup concluído! 🎉"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
print_info "Próximos passos:"
echo ""
echo "  1. ${BLUE}Edite o arquivo .env${NC} com suas configurações"
echo "     ${YELLOW}nano .env${NC}"
echo ""
echo "  2. ${BLUE}Inicie o ambiente de desenvolvimento${NC}"
echo "     ${YELLOW}pnpm dev${NC}"
echo ""
echo "  3. ${BLUE}Acesse a documentação da API${NC}"
echo "     ${YELLOW}http://localhost:3001/api-docs${NC}"
echo ""
echo "  4. ${BLUE}Verifique o health check${NC}"
echo "     ${YELLOW}curl http://localhost:3001/health${NC}"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
print_info "Para produção com Docker completo:"
echo "     ${YELLOW}pnpm docker:build${NC}"
echo "     ${YELLOW}pnpm docker:up${NC}"
echo ""
