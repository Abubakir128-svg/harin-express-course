import express from 'express';
import { pathToFileURL } from 'node:url';
import { rateLimit } from './rate-limit.js';
import { cors } from './cors.js';
import { crudRouter, searchProducts, sendError } from './controllers/shop.js';
import { createServices } from './services/shop.js';

function requireAuthorization(req, res, next) {
  if (!req.get('Authorization')?.trim()) return res.status(401).json({ error: 'Требуется авторизация' });
  next();
}

export function createApp({ logger = console.log, rateOptions } = {}) {
  const app = express();
  const services = createServices();
  app.use((req, _res, next) => {
    logger([new Date().toISOString(), req.method, req.url].join(' '));
    next();
  });
  app.use(cors);
  app.use(rateLimit(rateOptions));
  app.use(express.json());
  app.get('/', (_req, res) => res.json({ service: 'Учебный интернет-магазин' }));
  app.post('/echo', (req, res) => res.json(req.body ?? {}));
  app.get('/admin', requireAuthorization, (_req, res) => res.json({ access: 'admin' }));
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
  createApp().listen(port, host, () => console.log(`http://${host}:${port}`));
}
