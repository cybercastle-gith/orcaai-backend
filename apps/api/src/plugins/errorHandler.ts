import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError, z } from 'zod';

import { config } from '../config.js';

export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(422).send({
        error: 'ValidationError',
        message: 'Dados inválidos.',
        issues: z.treeifyError(error),
      });
    }

    const statusCode = error.statusCode ?? 500;

    if (statusCode >= 500) {
      request.log.error({ err: error }, 'erro não tratado');
    }

    return reply.status(statusCode).send({
      error: error.name,
      // não vaza detalhe interno de 5xx em produção
      message:
        statusCode >= 500 && config.isProduction ? 'Erro interno do servidor.' : error.message,
    });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({
      error: 'NotFound',
      message: `Rota ${request.method} ${request.url} não encontrada.`,
    }),
  );
}
