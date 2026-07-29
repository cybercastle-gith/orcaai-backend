import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { FastifyInstance } from 'fastify';
import { jsonSchemaTransform } from 'fastify-type-provider-zod';

import { config } from '../config.js';

export async function registerSwagger(app: FastifyInstance): Promise<void> {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'OrçaAI API',
        description: 'API do OrçaAI — orçamentos via WhatsApp.',
        version: '1.0.0',
      },
      servers: [{ url: `http://localhost:${config.port}` }],
    },
    // converte os schemas zod das rotas em OpenAPI
    transform: jsonSchemaTransform,
  });

  await app.register(swaggerUi, {
    routePrefix: '/api-docs',
    uiConfig: { docExpansion: 'list', deepLinking: true },
  });
}
