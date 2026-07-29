import type { FastifyInstance } from 'fastify';

import { accountRoutes } from './account/account.routes.js';

/** Ponto único de registro dos módulos de domínio. */
export async function registerModules(app: FastifyInstance): Promise<void> {
  await app.register(accountRoutes, { prefix: '/accounts' });
}
