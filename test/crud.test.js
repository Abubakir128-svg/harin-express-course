import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/main.js';

test('CRUD для товаров, заказов и пользователей по HTTP', async (t) => {
  const fixtures = [
    ['/products', { name: 'Чай', price: 250 }, { price: 330 }],
    ['/users', { name: 'Ирина', email: 'irina@example.com', password: 'study-pass' }, { name: 'Ирина И.' }],
    ['/orders', { userId: 1, items: [{ productId: 1, quantity: 2 }] }, { status: 'paid' }],
  ];
  for (const [path, payload, changes] of fixtures) {
    const server = createApp({ logger: () => {}, rateOptions: { max: 100 } }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => server.close());
    const base = `http://127.0.0.1:${server.address().port}${path}`;
    const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const created = await fetch(base, json('POST', payload));
    assert.equal(created.status, 201);
    const row = await created.json();
    assert.equal(row.id, 1);
    assert.ok(!Object.hasOwn(row, 'password'));
    assert.deepEqual(await (await fetch(base)).json(), [row]);
    assert.deepEqual(await (await fetch(`${base}/1`)).json(), row);
    const updated = await (await fetch(`${base}/1`, json('PATCH', changes))).json();
    assert.deepEqual(updated, { ...row, ...changes });
    assert.equal((await fetch(`${base}/1`, { method: 'DELETE' })).status, 204);
    assert.equal((await fetch(`${base}/1`)).status, 404);
  }
});
