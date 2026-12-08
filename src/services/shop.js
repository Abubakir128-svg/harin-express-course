import { createCollection, Order, Product, User } from '../models.js';
import { orderInput, productInput, userInput } from '../utils/validators.js';

const identity = row => row;
export const publicUser = ({ id, name, email }) => ({ id, name, email });

function createService(repository, validate, present = identity) {
  return {
    async list() {
      return (await repository.list()).map(present);
    },
    async find(id) {
      const row = await repository.find(id);
      return row && present(row);
    },
    async create(body) {
      return present(await repository.create(validate(body, false)));
    },
    async update(id, body) {
      const row = await repository.update(id, validate(body, true));
      return row && present(row);
    },
    remove: id => repository.remove(id),
  };
}

export function createServices() {
  return {
    products: createService(createCollection(Product), productInput),
    orders: createService(createCollection(Order), orderInput),
    users: createService(createCollection(User), userInput, publicUser),
  };
}
