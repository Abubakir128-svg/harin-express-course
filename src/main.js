import express from 'express';
import { pathToFileURL } from 'node:url';
import { createCollection, Order, Product, User } from './models.js';
import { rateLimit } from './rate-limit.js';
import { cors } from './cors.js';

const notFound = res => res.status(404).json({ error: 'Запись не найдена' });

function requireAuthorization(req, res, next) {
  if (!req.get('Authorization')?.trim()) return res.status(401).json({ error: 'Требуется авторизация' });
  next();
}

function registerCrud(router, path, collection) {
  router.get(path || '/', (_req, res) => res.json(collection.list()));
  router.get(`${path}/:id`, (req, res) => {
    const row = collection.find(Number(req.params.id));
    return row ? res.json(row) : notFound(res);
  });
  router.post(path || '/', (req, res) => res.status(201).json(collection.create(req.body ?? {})));
  const update = (req, res) => {
    const row = collection.update(Number(req.params.id), req.body ?? {});
    return row ? res.json(row) : notFound(res);
  };
  router.put(`${path}/:id`, update);
  router.patch(`${path}/:id`, update);
  router.delete(`${path}/:id`, (req, res) => {
    return collection.remove(Number(req.params.id)) ? res.status(204).end() : notFound(res);
  });
}

export function createApp({ logger = console.log, rateOptions } = {}) {
  const app = express();
  const products = createCollection(Product);
  const users = express.Router();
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
  app.get('/search', (req, res) => {
    const { q } = req.query;
    if (typeof q !== 'string') return res.status(400).json({ error: 'Укажите параметр q' });
    const query = q.toLowerCase();
    const results = products.list().filter(product => String(product.name ?? '').toLowerCase().includes(query));
    return res.json({ q, results });
  });
  registerCrud(app, '/products', products);
  registerCrud(app, '/orders', createCollection(Order));
  registerCrud(users, '', createCollection(User));
  app.use('/users', users);
  return app;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const host = '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  createApp().listen(port, host, () => console.log(`http://${host}:${port}`));
}
