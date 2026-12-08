import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DataTypes, Sequelize, UniqueConstraintError } from 'sequelize';
import { InputError } from './utils/validators.js';

const plain = row => row?.get({ plain: true });

function uniqueEmail(error) {
  if (error instanceof UniqueConstraintError) {
    throw new InputError('Пользователь с таким адресом уже существует', 409);
  }
  throw error;
}

function repository(model) {
  return {
    async list() {
      return (await model.findAll({ order: [['id', 'ASC']] })).map(plain);
    },
    async find(id) {
      return plain(await model.findByPk(id));
    },
    async create(fields) {
      return plain(await model.create(fields).catch(uniqueEmail));
    },
    async update(id, fields) {
      const row = await model.findByPk(id);
      if (!row) return undefined;
      return plain(await row.update(fields).catch(uniqueEmail));
    },
    async remove(id) {
      return (await model.destroy({ where: { id } })) > 0;
    },
  };
}

export async function openDatabase(storage) {
  if (storage !== ':memory:') await mkdir(dirname(storage), { recursive: true });
  const sequelize = new Sequelize({ dialect: 'sqlite', storage, logging: false, define: { timestamps: false } });
  const primaryKey = () => ({ type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true });
  const required = type => ({ type, allowNull: false });
  const Product = sequelize.define('Product', {
    id: primaryKey(), name: required(DataTypes.STRING), price: required(DataTypes.DOUBLE),
  });
  const Order = sequelize.define('Order', {
    id: primaryKey(), userId: required(DataTypes.INTEGER), items: required(DataTypes.JSON), status: required(DataTypes.STRING),
  });
  const User = sequelize.define('User', {
    id: primaryKey(), name: required(DataTypes.STRING),
    email: { ...required(DataTypes.TEXT), unique: true }, passwordHash: required(DataTypes.STRING),
  });
  try {
    await sequelize.sync();
  } catch (error) {
    await sequelize.close();
    throw error;
  }

  return {
    sequelize,
    repositories: {
      products: repository(Product),
      orders: repository(Order),
      users: {
        ...repository(User),
        async findByEmail(email) {
          return plain(await User.findOne({ where: { email } }));
        },
      },
    },
  };
}
