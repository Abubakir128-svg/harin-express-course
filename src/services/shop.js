import { createCollection, Order, Product, User } from '../models.js';
import { credentialsInput, orderInput, productInput, userInput } from '../utils/validators.js';
import { hashPassword, verifyPassword } from '../utils/passwords.js';

const identity = row => row;
const verificationFallback = `${'0'.repeat(32)}:${'0'.repeat(64)}`;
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
  const users = createCollection(User);
  users.findByEmail = email => users.list().find(user => user.email === email);
  return {
    products: createCollection(Product), orders: createCollection(Order), users,
  };
}

export function createServices(repositories = memoryRepositories()) {
  const users = createService(repositories.users, userInput, publicUser, prepareUser);
  users.authenticate = async body => {
    const { email, password } = credentialsInput(body);
    const user = await repositories.users.findByEmail(email);
    const hash = user?.passwordHash ?? verificationFallback;
    const valid = await verifyPassword(password, hash);
    return user && valid ? publicUser(user) : undefined;
  };
  return {
    products: createService(repositories.products, productInput),
    orders: createService(repositories.orders, orderInput),
    users,
  };
}
