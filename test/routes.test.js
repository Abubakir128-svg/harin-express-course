import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/main.js';

const json = (body, method = 'POST') => ({ method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

async function start(t, options) {
  const server = createApp({ logger: () => {}, ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

test('поиск, echo, журнал и обработка ошибок ввода', async t => {
  const logs = [];
  const base = await start(t, { logger: record => logs.push(record), rateOptions: { max: 30 } });
  await fetch(base + '/products', json({ name: 'Чай', price: 250 }));
  const result = await (await fetch(base + '/search?q=' + encodeURIComponent('ча'))).json();
  assert.equal(result.q, 'ча');
  assert.equal(result.results[0].name, 'Чай');
  assert.equal((await fetch(base + '/search')).status, 400);
  assert.deepEqual(await (await fetch(base + '/echo', json({ ok: true }))).json(), { ok: true });
  assert.match(logs.at(-1), /\d{4}-\d{2}-\d{2}T[^ ]+ POST \/echo$/);
  assert.equal((await fetch(base + '/admin')).status, 401);
  assert.equal((await fetch(base + '/users', json({ name: 'A', email: 'bad', password: 'study-pass' }))).status, 400);
  assert.equal((await fetch(base + '/users', json({ name: 'A', email: 'a@example.com', password: 'short' }))).status, 400);
  assert.equal((await fetch(base + '/products', json({ name: 'A', price: -1 }))).status, 400);
});

test('ограничение сбрасывается по времени и CORS ограничен двумя адресами', async t => {
  let time = 0;
  const base = await start(t, { rateOptions: { now: () => time } });
  for (let index = 0; index < 5; index++) {
    const res = await fetch(base, { headers: { Origin: 'http://localhost:5173' } });
    assert.equal(res.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(res.status, 200);
  }
  const rejected = await fetch(base);
  assert.equal(rejected.status, 429);
  assert.equal((await rejected.json()).error, 'Слишком много запросов');
  time = 10_000;
  const allowed = await fetch(base, { headers: { Origin: 'http://localhost:3000' } });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  assert.equal((await fetch(base, { headers: { Origin: 'https://example.com' } })).headers.get('access-control-allow-origin'), null);
  const preflight = await fetch(base + '/echo', {
    method: 'OPTIONS', headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-methods'), /\bPOST\b/);
});

test('JWT выдаётся после проверки пароля и даёт доступ к /admin', async t => {
  const base = await start(t, { rateOptions: { max: 30 } });
  const user = { name: 'Ирина', email: 'irina@example.com', password: 'study-pass' };
  assert.equal((await fetch(base + '/users', json(user))).status, 201);
  assert.equal((await fetch(base + '/login', json({ ...user, password: 'bad-password' }))).status, 401);
  const login = await fetch(base + '/login', json(user));
  assert.equal(login.status, 200);
  const { token } = await login.json();
  assert.ok(token);
  const headers = { Authorization: `Bearer ${token}` };
  const authorized = await fetch(base + '/admin', { headers });
  assert.equal(authorized.status, 200);
  assert.equal((await authorized.json()).user.id, 1);
  assert.equal((await fetch(base + '/users/1', { method: 'DELETE' })).status, 204);
  assert.equal((await fetch(base + '/admin', { headers })).status, 401);
});
