import { Router } from 'express';
import { id, InputError } from '../utils/validators.js';

const notFound = res => res.status(404).json({ error: 'Запись не найдена' });

export function crudRouter(service) {
  const router = Router();
  router.get('/', async (_req, res) => res.json(await service.list()));
  router.get('/:id', async (req, res) => {
    const row = await service.find(id(req.params.id));
    return row ? res.json(row) : notFound(res);
  });
  router.post('/', async (req, res) => res.status(201).json(await service.create(req.body)));
  const update = async (req, res) => {
    const row = await service.update(id(req.params.id), req.body);
    return row ? res.json(row) : notFound(res);
  };
  router.put('/:id', update);
  router.patch('/:id', update);
  router.delete('/:id', async (req, res) => (
    await service.remove(id(req.params.id)) ? res.status(204).end() : notFound(res)
  ));
  return router;
}

export const searchProducts = service => async (req, res) => {
  const { q } = req.query;
  if (typeof q !== 'string') throw new InputError('Укажите параметр q');
  const term = q.toLowerCase();
  const results = (await service.list()).filter(product => product.name.toLowerCase().includes(term));
  return res.json({ q, results });
};

export function sendError(error, _req, res, next) {
  if (res.headersSent) return next(error);
  if (error instanceof InputError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON' });
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Слишком большой запрос' });
  console.error('Ошибка обработки запроса:', error.name);
  return res.status(500).json({ error: 'Ошибка сервера' });
}
