# 📚 Guia Prático de Uso - Prisma OrçaAI

Este guia mostra como usar cada model do seu projeto na prática.

---

## 📋 Índice

1. [Setup Inicial](#setup-inicial)
2. [Account - Contas](#account---contas)
3. [Customer - Clientes](#customer---clientes)
4. [Conversation - Conversas](#conversation---conversas)
5. [Message - Mensagens](#message---mensagens)
6. [Quote - Orçamentos](#quote---orçamentos)
7. [QuoteTemplate - Templates](#quotetemplate---templates)
8. [Charge - Cobranças](#charge---cobranças)
9. [WebhookEvent - Webhooks](#webhookevent---webhooks)
10. [Queries Complexas](#queries-complexas)

---

## Setup Inicial

### 1. Aplicar o novo schema

```bash
# Gerar migration
pnpm db:migrate

# Digite o nome: "create_complete_schema"
```

### 2. Usar no código

```typescript
import { prisma } from '@orcaai/db';
```

---

## Account - Contas

### Criar uma conta (onboarding)

```typescript
const account = await prisma.account.create({
  data: {
    email: 'empresa@example.com',
    passwordHash: await hash('senha123'),
    ownerName: 'João Silva',
    tradeName: 'Empresa XYZ Ltda',
    document: '12345678000190', // CNPJ
    phone: '+5511999999999',
    addressLine: 'Rua Exemplo, 123 - São Paulo/SP',
    planCode: 'TRIAL',
    status: 'ONBOARDING',
    onboardingDone: false
  }
});
```

### Completar onboarding

```typescript
await prisma.account.update({
  where: { id: accountId },
  data: {
    onboardingDone: true,
    status: 'ACTIVE',
    aiSystemPrompt: 'Você é um assistente profissional e educado...',
    onboardingAnswers: {
      businessType: 'Serviços',
      avgTicket: 500,
      workingHours: '9h-18h'
    }
  }
});
```

### Conectar WhatsApp

```typescript
await prisma.account.update({
  where: { id: accountId },
  data: {
    waProvider: 'Z_API',
    waInstanceId: 'instance-123',
    waPhone: '+5511988888888',
    waStatus: 'CONNECTED',
    waConnectedAt: new Date()
  }
});
```

### Buscar conta com todos os relacionamentos

```typescript
const account = await prisma.account.findUnique({
  where: { email: 'empresa@example.com' },
  include: {
    customers: true,
    quotes: { take: 10, orderBy: { createdAt: 'desc' } },
    quoteTemplates: { where: { isActive: true } },
    charges: { where: { status: 'PENDING' } }
  }
});
```

### Upgrade de plano

```typescript
await prisma.account.update({
  where: { id: accountId },
  data: {
    planCode: 'PRO',
    aiCostLimitBrl: 100.00,
    subscriptionDueDate: new Date('2024-02-01')
  }
});
```

### Bloquear conta por inadimplência

```typescript
await prisma.account.update({
  where: { id: accountId },
  data: {
    status: 'BLOCKED'
  }
});
```

---

## Customer - Clientes

### Criar cliente

```typescript
const customer = await prisma.customer.create({
  data: {
    accountId: accountId,
    phoneE164: '+5511977777777',
    name: 'Maria Santos',
    document: '12345678900', // CPF
    email: 'maria@example.com',
    addressLine: 'Av. Paulista, 1000 - São Paulo/SP'
  }
});
```

### Buscar ou criar (upsert)

```typescript
const customer = await prisma.customer.upsert({
  where: {
    // Como não temos unique em phoneE164, usamos uma alternativa
    accountId_phoneE164: {
      accountId: accountId,
      phoneE164: '+5511977777777'
    }
  },
  update: {
    name: 'Maria Santos Silva', // Atualiza se existir
    email: 'maria.nova@example.com'
  },
  create: {
    accountId: accountId,
    phoneE164: '+5511977777777',
    name: 'Maria Santos',
    email: 'maria@example.com'
  }
});
```

**Nota:** Para o upsert funcionar, você precisa adicionar um `@@unique` no schema:

```prisma
model Customer {
  // ...
  @@unique([accountId, phoneE164])
}
```

### Listar clientes de uma conta

```typescript
const customers = await prisma.customer.findMany({
  where: { accountId: accountId },
  orderBy: { createdAt: 'desc' },
  take: 50,
  include: {
    _count: {
      select: {
        conversations: true,
        quotes: true
      }
    }
  }
});
```

### Buscar cliente com histórico completo

```typescript
const customer = await prisma.customer.findUnique({
  where: { id: customerId },
  include: {
    conversations: {
      include: {
        messages: { take: 10, orderBy: { createdAt: 'desc' } }
      },
      orderBy: { createdAt: 'desc' }
    },
    quotes: {
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    }
  }
});
```

---

## Conversation - Conversas

### Criar conversa

```typescript
const conversation = await prisma.conversation.create({
  data: {
    accountId: accountId,
    customerId: customerId,
    status: 'OPEN',
    lastMessageAt: new Date()
  }
});
```

### Atualizar status da conversa

```typescript
await prisma.conversation.update({
  where: { id: conversationId },
  data: {
    status: 'WAITING_APPROVAL',
    lastMessageAt: new Date()
  }
});
```

### Buscar conversas abertas de uma conta

```typescript
const openConversations = await prisma.conversation.findMany({
  where: {
    accountId: accountId,
    status: 'OPEN'
  },
  include: {
    customer: true,
    messages: {
      take: 1,
      orderBy: { createdAt: 'desc' }
    }
  },
  orderBy: { lastMessageAt: 'desc' }
});
```

### Transferir para humano

```typescript
await prisma.conversation.update({
  where: { id: conversationId },
  data: {
    status: 'HUMAN',
    lastMessageAt: new Date()
  }
});
```

### Fechar conversa

```typescript
await prisma.conversation.update({
  where: { id: conversationId },
  data: {
    status: 'CLOSED'
  }
});
```

---

## Message - Mensagens

### Criar mensagem de entrada (cliente)

```typescript
const message = await prisma.message.create({
  data: {
    conversationId: conversationId,
    direction: 'IN',
    sender: 'CUSTOMER',
    body: 'Gostaria de um orçamento',
    providerMessageId: 'msg-zapi-123'
  }
});

// Atualizar lastMessageAt da conversa
await prisma.conversation.update({
  where: { id: conversationId },
  data: { lastMessageAt: new Date() }
});
```

### Criar mensagem da IA

```typescript
const message = await prisma.message.create({
  data: {
    conversationId: conversationId,
    direction: 'OUT',
    sender: 'AI',
    body: 'Claro! Vou preparar um orçamento para você.',
    tokensInput: 150,
    tokensOutput: 80,
    costBrl: 0.0025
  }
});

// Atualizar custo da IA na conversa
await prisma.conversation.update({
  where: { id: conversationId },
  data: {
    aiCostBrl: {
      increment: 0.0025
    }
  }
});
```

### Criar mensagem com mídia

```typescript
const message = await prisma.message.create({
  data: {
    conversationId: conversationId,
    direction: 'OUT',
    sender: 'AI',
    body: 'Aqui está o orçamento',
    mediaUrl: 'https://storage.example.com/quote-123.pdf',
    providerMessageId: 'msg-zapi-456'
  }
});
```

### Buscar histórico de mensagens

```typescript
const messages = await prisma.message.findMany({
  where: { conversationId: conversationId },
  orderBy: { createdAt: 'asc' },
  take: 100
});
```

---

## Quote - Orçamentos

### Criar orçamento completo com itens

```typescript
const quote = await prisma.quote.create({
  data: {
    accountId: accountId,
    customerId: customerId,
    conversationId: conversationId,
    quoteNumber: `ORC-${Date.now()}`,
    status: 'CRIADO',
    issueDate: new Date(),
    // Snapshot dos dados do cliente
    customerNameSnapshot: customer.name,
    customerDocumentSnapshot: customer.document,
    customerAddressSnapshot: customer.addressLine,
    customerEmailSnapshot: customer.email,
    customerPhoneSnapshot: customer.phoneE164,
    totalBrl: 1500.00,
    notes: 'Prazo de validade: 15 dias',
    items: {
      create: [
        {
          description: 'Serviço de instalação',
          quantity: 1,
          unitPriceBrl: 1000.00,
          lineTotalBrl: 1000.00
        },
        {
          description: 'Material elétrico',
          quantity: 5,
          unitPriceBrl: 100.00,
          lineTotalBrl: 500.00
        }
      ]
    }
  },
  include: { items: true }
});
```

### Atualizar status do orçamento

```typescript
await prisma.quote.update({
  where: { id: quoteId },
  data: {
    status: 'ENVIADO',
    sentAt: new Date(),
    pdfUrl: 'https://storage.example.com/quotes/123.pdf'
  }
});
```

### Cliente aceita orçamento

```typescript
await prisma.quote.update({
  where: { id: quoteId },
  data: {
    status: 'ACEITO'
  }
});
```

### Buscar orçamentos de um cliente

```typescript
const quotes = await prisma.quote.findMany({
  where: { customerId: customerId },
  include: {
    items: true,
    template: true
  },
  orderBy: { createdAt: 'desc' }
});
```

### Dashboard - Estatísticas de orçamentos

```typescript
const stats = await prisma.quote.groupBy({
  by: ['status'],
  where: {
    accountId: accountId,
    createdAt: {
      gte: new Date('2024-01-01')
    }
  },
  _count: true,
  _sum: {
    totalBrl: true
  }
});

// Resultado:
// [
//   { status: 'CRIADO', _count: 5, _sum: { totalBrl: 5000 } },
//   { status: 'ACEITO', _count: 3, _sum: { totalBrl: 4500 } },
// ]
```

---

## QuoteTemplate - Templates

### Criar template padrão

```typescript
const template = await prisma.quoteTemplate.create({
  data: {
    accountId: accountId,
    name: 'Template Padrão',
    isDefault: true,
    aiSelectionRule: 'Usar para todos os orçamentos padrão',
    layout: {
      header: {
        logo: 'https://files.crexi.com/users/1142950/f4b8d522b2ab46a8a26f912168811f0e.JPG',
        companyName: 'Empresa XYZ'
      },
      footer: {
        text: 'Obrigado pela preferência!'
      }
    },
    defaultNotes: 'Prazo de validade: 15 dias\nForma de pagamento: PIX ou Cartão'
  }
});
```

### Criar template específico

```typescript
const template = await prisma.quoteTemplate.create({
  data: {
    accountId: accountId,
    name: 'Template Urgente',
    aiSelectionRule: 'Usar quando cliente solicitar urgência ou prazo curto',
    layout: {
      header: { badge: 'URGENTE' }
    },
    defaultNotes: 'Atendimento expresso - 24h'
  }
});
```

### Buscar template ativo da conta

```typescript
const template = await prisma.quoteTemplate.findFirst({
  where: {
    accountId: accountId,
    isActive: true,
    isDefault: true
  }
});
```

### Desativar template (soft delete)

```typescript
await prisma.quoteTemplate.update({
  where: { id: templateId },
  data: { isActive: false }
});
```

---

## Charge - Cobranças

### Criar cobrança de assinatura

```typescript
const charge = await prisma.charge.create({
  data: {
    accountId: accountId,
    type: 'SUBSCRIPTION',
    status: 'PENDING',
    amountBrl: 49.90,
    referenceMonth: new Date('2024-02-01'),
    dueAt: new Date('2024-02-05')
  }
});
```

### Criar cobrança de excedente

```typescript
const charge = await prisma.charge.create({
  data: {
    accountId: accountId,
    type: 'OVERAGE',
    status: 'PENDING',
    amountBrl: 15.00,
    referenceMonth: new Date('2024-01-01'),
    dueAt: new Date('2024-02-05')
  }
});
```

### Atualizar com dados do PIX (Abacate Pay)

```typescript
await prisma.charge.update({
  where: { id: chargeId },
  data: {
    providerChargeId: 'abacate-charge-123',
    pixCopyPaste: '00020126580014br.gov.bcb.pix...',
    pixQrcodeUrl: 'https://qr.io/blog/wp-content/uploads/2024/11/qr-codes-for-payments-1024x683.jpg'
  }
});
```

### Marcar como pago

```typescript
await prisma.charge.update({
  where: { id: chargeId },
  data: {
    status: 'PAID',
    paidAt: new Date()
  }
});
```

### Buscar cobranças pendentes

```typescript
const pendingCharges = await prisma.charge.findMany({
  where: {
    status: 'PENDING',
    dueAt: { lte: new Date() } // Vencidas
  },
  include: { account: true }
});
```

---

## WebhookEvent - Webhooks

### Registrar webhook recebido

```typescript
const webhook = await prisma.webhookEvent.create({
  data: {
    source: 'ZAPI',
    externalId: 'zapi-event-123',
    payload: {
      type: 'message',
      data: {
        from: '+5511999999999',
        body: 'Olá'
      }
    },
    processed: false
  }
});
```

### Marcar como processado

```typescript
await prisma.webhookEvent.update({
  where: { id: webhookId },
  data: {
    processed: true
  }
});
```

### Marcar erro no processamento

```typescript
await prisma.webhookEvent.update({
  where: { id: webhookId },
  data: {
    processed: true,
    errorMessage: 'Falha ao enviar mensagem: timeout'
  }
});
```

### Buscar eventos não processados

```typescript
const pending = await prisma.webhookEvent.findMany({
  where: { processed: false },
  orderBy: { receivedAt: 'asc' },
  take: 100
});
```

### Idempotência (evitar duplicatas)

```typescript
// Usar upsert com unique constraint
const webhook = await prisma.webhookEvent.upsert({
  where: {
    source_externalId: {
      source: 'ZAPI',
      externalId: 'zapi-event-123'
    }
  },
  update: {}, // Não faz nada se já existe
  create: {
    source: 'ZAPI',
    externalId: 'zapi-event-123',
    payload: eventData
  }
});
```

---

## Queries Complexas

### Dashboard completo da conta

```typescript
const dashboard = await prisma.account.findUnique({
  where: { id: accountId },
  include: {
    _count: {
      select: {
        customers: true,
        quotes: true,
        conversations: true
      }
    },
    quotes: {
      where: {
        createdAt: {
          gte: new Date(new Date().setDate(1)) // Mês atual
        }
      },
      select: {
        status: true,
        totalBrl: true
      }
    },
    charges: {
      where: { status: 'PENDING' },
      select: {
        amountBrl: true,
        dueAt: true
      }
    }
  }
});
```

### Relatório de conversões (orçamentos aceitos)

```typescript
const conversions = await prisma.quote.findMany({
  where: {
    accountId: accountId,
    status: 'ACEITO',
    createdAt: {
      gte: startDate,
      lte: endDate
    }
  },
  include: {
    customer: true,
    items: true
  },
  orderBy: { createdAt: 'desc' }
});

const totalAccepted = conversions.reduce((sum, q) => 
  sum + Number(q.totalBrl), 0
);
```

### Clientes mais ativos

```typescript
const topCustomers = await prisma.customer.findMany({
  where: { accountId: accountId },
  include: {
    _count: {
      select: {
        conversations: true,
        quotes: true
      }
    },
    quotes: {
      where: { status: 'ACEITO' },
      select: { totalBrl: true }
    }
  },
  orderBy: {
    quotes: {
      _count: 'desc'
    }
  },
  take: 10
});
```

### Conversas sem resposta (SLA)

```typescript
const unanswered = await prisma.conversation.findMany({
  where: {
    accountId: accountId,
    status: 'OPEN',
    lastMessageAt: {
      lte: new Date(Date.now() - 30 * 60 * 1000) // 30 min atrás
    }
  },
  include: {
    customer: true,
    messages: {
      take: 1,
      orderBy: { createdAt: 'desc' }
    }
  }
});
```

### Custo de IA por conversa

```typescript
const aiCosts = await prisma.conversation.findMany({
  where: {
    accountId: accountId,
    aiCostBrl: { gt: 0 }
  },
  select: {
    id: true,
    customer: { select: { name: true } },
    aiCostBrl: true,
    messages: {
      where: { sender: 'AI' },
      select: {
        tokensInput: true,
        tokensOutput: true,
        costBrl: true
      }
    }
  },
  orderBy: { aiCostBrl: 'desc' },
  take: 20
});
```

---

## 🔥 Dicas Avançadas

### Transações

```typescript
await prisma.$transaction(async (tx) => {
  // Criar orçamento
  const quote = await tx.quote.create({
    data: { /* ... */ }
  });

  // Atualizar conversa
  await tx.conversation.update({
    where: { id: conversationId },
    data: { status: 'WAITING_APPROVAL' }
  });

  // Registrar mensagem
  await tx.message.create({
    data: {
      conversationId: conversationId,
      direction: 'OUT',
      sender: 'AI',
      body: `Orçamento ${quote.quoteNumber} criado!`
    }
  });
});
```

### Soft Delete

```typescript
// Marcar como inativo ao invés de deletar
await prisma.quoteTemplate.update({
  where: { id: templateId },
  data: { isActive: false }
});

// Buscar apenas ativos
const active = await prisma.quoteTemplate.findMany({
  where: {
    accountId: accountId,
    isActive: true
  }
});
```

### Paginação

```typescript
const page = 1;
const pageSize = 20;

const [quotes, total] = await Promise.all([
  prisma.quote.findMany({
    where: { accountId: accountId },
    skip: (page - 1) * pageSize,
    take: pageSize,
    orderBy: { createdAt: 'desc' }
  }),
  prisma.quote.count({
    where: { accountId: accountId }
  })
]);

const totalPages = Math.ceil(total / pageSize);
```

---

**OrçaAI** - Guia completo de uso do Prisma 🚀
