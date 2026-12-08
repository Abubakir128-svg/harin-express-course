import express from 'express';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rateLimit } from './rate-limit.js';
import { cors } from './cors.js';
import { crudRouter, searchProducts, sendError } from './controllers/shop.js';
import { createServices } from './services/shop.js';
import { openDatabase } from './database.js';
import { authHandlers } from './controllers/auth.js';
import { startCleanup } from './workers/cleanup.js';

export function createApp({
  logger = console.log, rateOptions, repositories,
  jwtSecret = process.env.JWT_SECRET || randomBytes(32),
} = {}) {
  const app = express();
  const services = createServices(repositories);
  const auth = authHandlers(services.users, jwtSecret);
  app.use((req, _res, next) => {
    logger([new Date().toISOString(), req.method, req.url].join(' '));
    next();
  });
  app.use(cors);
  app.use(rateLimit(rateOptions));
  app.use(express.json());
  app.get('/', (_req, res) => res.json({ service: 'Учебный интернет-магазин' }));
  app.post('/echo', (req, res) => res.json(req.body ?? {}));
  app.post('/login', auth.login);
  app.get('/admin', auth.requireUser, (req, res) => res.json({ access: 'admin', user: req.user }));
  app.get('/search', searchProducts(services.products));
  app.use('/products', crudRouter(services.products));
  app.use('/orders', crudRouter(services.orders));
  app.use('/users', crudRouter(services.users));
  app.use(sendError);
  return app;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const host = '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  const database = await openDatabase(process.env.SHOP_DB ?? resolve('data', 'shop.sqlite'));
  const cleanup = startCleanup(() => database.purgeDeleted());
  const server = createApp({ repositories: database.repositories }).listen(port, host, () => console.log(`http://${host}:${port}`));
  server.once('close', async () => {
    await cleanup.stop();
    await database.sequelize.close();
  });
  process.once('SIGINT', () => server.close());
  process.once('SIGTERM', () => server.close());
}
