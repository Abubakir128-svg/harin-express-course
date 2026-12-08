import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { openDatabase } from '../src/database.js';
import { createApp } from '../src/main.js';
import { verifyPassword } from '../src/utils/passwords.js';

const json = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('SQLite сохраняет записи, пароль хешируется, email уникален', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'harin-shop-'));
  const storage = join(directory, 'test.sqlite');
  const user = { name: 'Ирина', email: 'irina@example.com', password: 'study-pass' };
  let database;
  let server;
  try {
    database = await openDatabase(storage);
    server = createApp({ logger: () => {}, repositories: database.repositories }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/users`;
    const result = await fetch(base, json(user));
    assert.equal(result.status, 201);
    assert.deepEqual(await result.json(), { id: 1, name: user.name, email: user.email });
    const duplicate = await fetch(base, json({ ...user, email: 'IRINA@EXAMPLE.COM' }));
    assert.equal(duplicate.status, 409);
    await duplicate.json();
    await new Promise(resolve => server.close(resolve));
    server = undefined;
    await database.sequelize.close();

    database = await openDatabase(storage);
    const stored = await database.repositories.users.find(1);
    assert.equal(stored.email, user.email);
    assert.notEqual(stored.passwordHash, user.password);
    assert.equal(await verifyPassword(user.password, stored.passwordHash), true);
    assert.equal(await verifyPassword('wrong-pass', stored.passwordHash), false);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (database) await database.sequelize.close();
    await unlink(storage).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(directory);
  }
});
