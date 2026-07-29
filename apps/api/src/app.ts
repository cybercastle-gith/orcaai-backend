import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { prisma } from '@orcaai/db';
import Fastify, { type FastifyInstance } from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { config } from './config.js';
import { registerModules } from './modules/routes.js';
import { registerErrorHandler } from './plugins/errorHandler.js';
import { registerSwagger } from './plugins/swagger.js';

export class App {
  private readonly _app: FastifyInstance;

  constructor() {
    this._app = Fastify({
      logger: { level: config.isProduction ? 'info' : 'debug' },
      trustProxy: true,
    });

    // o zod passa a ser a fonte da verdade de validação e serialização das rotas
    this._app.setValidatorCompiler(validatorCompiler);
    this._app.setSerializerCompiler(serializerCompiler);

    this.registerGracefulShutdown();
  }

  private registerGracefulShutdown(): void {
    const handleShutdown = async (signal: string) => {
      this._app.log.info(`[App] recebida ${signal}; encerrando...`);
      try {
        // fecha o servidor antes do banco: requisições em voo terminam com conexão viva
        await this._app.close();
        await prisma.$disconnect();
        process.exit(0);
      } catch (error) {
        this._app.log.error({ err: error }, '[App] falha no shutdown');
        process.exit(1);
      }
    };

    process.once('SIGINT', () => void handleShutdown('SIGINT'));
    process.once('SIGTERM', () => void handleShutdown('SIGTERM'));
  }

  private async plugins(): Promise<void> {
    await this._app.register(helmet, {
      // o Swagger UI usa script inline; só relaxamos a CSP onde ele é servido
      contentSecurityPolicy: config.docsEnabled
        ? {
            directives: {
              'default-src': ["'self'"],
              'base-uri': ["'self'"],
              'font-src': ["'self'", 'https:', 'data:'],
              'form-action': ["'self'"],
              'frame-ancestors': ["'self'"],
              'img-src': ["'self'", 'data:', 'https:'],
              'object-src': ["'none'"],
              'script-src': ["'self'", "'unsafe-inline'"],
              'style-src': ["'self'", 'https:', "'unsafe-inline'"],
            },
          }
        : undefined,
    });
    await this._app.register(cors, {
      origin: config.corsOrigins,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE'],
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
    });
  }

  private async routes(): Promise<void> {
    // precisa vir antes das rotas: o swagger coleta os schemas no registro delas
    if (config.docsEnabled) {
      await registerSwagger(this._app);
    }

    this._app.get(
      '/health',
      {
        schema: {
          tags: ['infra'],
          summary: 'Verifica se a API está no ar.',
          response: {
            200: z.object({ status: z.string(), mode: z.string() }),
          },
        },
      },
      async () => ({ status: 'ok', mode: config.mode }),
    );

    // precisa vir ANTES do register dos módulos: o Fastify não propaga o error
    // handler para contextos encapsulados que já foram criados
    registerErrorHandler(this._app);

    await registerModules(this._app);
  }

  private async initDatabase(): Promise<void> {
    try {
      await prisma.$connect();
      this._app.log.info('DataBase connected');
    } catch (error) {
      this._app.log.error({ err: error }, 'DataBase error');
      process.exit(1);
    }
  }

  public async listen(): Promise<void> {
    await this.plugins();
    await this.routes();
    await this.initDatabase();

    await this._app.listen({ port: config.port, host: '0.0.0.0' });
    this._app.log.info(`🚀 Server running at http://0.0.0.0:${config.port}`);
  }

  public get app(): FastifyInstance {
    return this._app;
  }
}
