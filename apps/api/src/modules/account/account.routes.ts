import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { accountPublicSchema, createAccountSchema } from './account.schema.js';
import { AccountService } from './account.service.js';

const errorSchema = z.object({ error: z.string(), message: z.string() });

export async function accountRoutes(app: FastifyInstance): Promise<void> {
  const service = new AccountService();

  app.withTypeProvider<ZodTypeProvider>().post(
    '',
    {
      schema: {
        tags: ['account'],
        summary: 'Cadastra uma nova conta.',
        body: createAccountSchema,
        response: {
          201: accountPublicSchema,
          409: errorSchema,
          422: errorSchema.extend({ issues: z.unknown() }),
        },
      },
    },
    async (request, reply) => {
      // request.body já vem validado e normalizado pelo zod (CPF/telefone só dígitos)
      const account = await service.create(request.body);

      return reply.status(201).send(account);
    },
  );
}
