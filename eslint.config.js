import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', 'packages/db/src/generated/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['packages/core/**/*.ts'],
    rules: {
      // packages/core não importa framework
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['fastify', 'fastify/*', '@fastify/*', 'bullmq', 'ioredis', '@orcaai/db'],
              message:
                'packages/core é agnóstico de framework e infraestrutura: use as ports em src/ports.',
            },
          ],
        },
      ],
    },
  },
);
