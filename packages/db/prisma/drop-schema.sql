-- Zera o banco: derruba o schema public inteiro (tabelas, enums, índices e o
-- histórico de migrations em _prisma_migrations) e recria vazio.
--
-- Prisma não gera down migrations, então "reverter" aqui significa reconstruir:
-- este arquivo desfaz TUDO de uma vez. Use `pnpm db:reset` se o que você quer é
-- voltar ao banco vazio e já reaplicar as migrations em seguida.
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
