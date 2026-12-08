import { createCollection, Order, Product, User } from '../models.js';
import { orderInput, productInput, userInput } from '../utils/validators.js';
import { hashPassword } from '../utils/passwords.js';

const identity = row => row;
export const publicUser = ({ id, name, email }) => ({ id, name, email });

function createService(repository, validate, present = identity, prepare = identity) {
  return {
    async list() {
      return (await repository.list()).map(present);
    },
    async find(id) {
      const row = await repository.find(id);
      return row && present(row);
    },
    async create(body) {
      return present(await repository.create(await prepare(validate(body, false))));
    },
    async update(id, body) {
      const row = await repository.update(id, await prepare(validate(body, true)));
      return row && present(row);
    },
    remove: id => repository.remove(id),
  };
}

async function prepareUser({ password, ...user }) {
  if (password !== undefined) user.passwordHash = await hashPassword(password);
  return user;
}

function memoryRepositories() {
  return {
    products: createCollection(Product), orders: createCollection(Order), users: createCollection(User),
  };
}

export function createServices(repositories = memoryRepositories()) {
  return {
    products: createService(repositories.products, productInput),
    orders: createService(repositories.orders, orderInput),
    users: createService(repositories.users, userInput, publicUser, prepareUser),
  };
}
