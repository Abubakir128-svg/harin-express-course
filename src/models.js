export class Product {
  constructor({ id, name, price }) {
    Object.assign(this, { id, name, price });
  }
}

export class User {
  constructor({ id, name, email, passwordHash }) {
    Object.assign(this, { id, name, email, passwordHash });
  }
}

export class Order {
  constructor({ id, userId, items, status = 'new' }) {
    Object.assign(this, { id, userId, items, status });
  }
}

export function createCollection(Entity) {
  const rows = [];
  let nextId = 1;

  return {
    list: () => rows.slice(),
    find: id => rows.find(row => row.id === id),
    create(fields) {
      const row = new Entity({ ...fields, id: nextId++ });
      rows.push(row);
      return row;
    },
    update(id, fields) {
      const index = rows.findIndex(row => row.id === id);
      if (index < 0) return undefined;
      const updated = new Entity({ ...rows[index], ...fields, id });
      rows[index] = updated;
      return updated;
    },
    remove(id) {
      const index = rows.findIndex(row => row.id === id);
      if (index < 0) return false;
      rows.splice(index, 1);
      return true;
    },
  };
}
