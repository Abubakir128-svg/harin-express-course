import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DataTypes, Sequelize, Transaction, UniqueConstraintError } from 'sequelize';
import { InputError } from './utils/validators.js';

const active = { isDeleted: false };
const deletedMarker = () => ({ type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false });

function plain(row) {
  if (!row) return undefined;
  const { isDeleted: _isDeleted, ...fields } = row.get({ plain: true });
  return fields;
}

function uniqueEmail(error) {
  if (error instanceof UniqueConstraintError) {
    throw new InputError('Пользователь с таким адресом уже существует', 409);
  }
  throw error;
}

function repository(model) {
  return {
    async list() {
      return (await model.findAll({ where: active, order: [['id', 'ASC']] })).map(plain);
    },
    async find(id) {
      return plain(await model.findOne({ where: { ...active, id } }));
    },
    async create(fields) {
      return plain(await model.create(fields).catch(uniqueEmail));
    },
    async update(id, fields) {
      if (Object.keys(fields).length) {
        const [count] = await model.update(fields, { where: { ...active, id } }).catch(uniqueEmail);
        if (!count) return undefined;
      }
      return plain(await model.findOne({ where: { ...active, id } }));
    },
    async remove(id) {
      const [count] = await model.update({ isDeleted: true }, { where: { ...active, id } });
      return count > 0;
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
    isDeleted: deletedMarker(),
  });
  const Order = sequelize.define('Order', {
    id: primaryKey(), userId: required(DataTypes.INTEGER), items: required(DataTypes.JSON), status: required(DataTypes.STRING),
    isDeleted: deletedMarker(),
  });
  const User = sequelize.define('User', {
    id: primaryKey(), name: required(DataTypes.STRING),
    email: { ...required(DataTypes.TEXT), unique: true }, passwordHash: required(DataTypes.STRING),
    isDeleted: deletedMarker(),
  });
  const models = [Order, Product, User];
  try {
    await sequelize.sync();
    const schema = sequelize.getQueryInterface();
    await sequelize.transaction({ type: Transaction.TYPES.IMMEDIATE }, async transaction => {
      for (const model of models) {
        const table = model.getTableName();
        const columns = await schema.describeTable(table, { transaction });
        if (!columns.isDeleted) await schema.addColumn(table, 'isDeleted', deletedMarker(), { transaction });
      }
    });
  } catch (error) {
    await sequelize.close();
    throw error;
  }

  return {
    sequelize,
    async purgeDeleted() {
      return sequelize.transaction(async transaction => {
        let total = 0;
        for (const model of models) {
          total += await model.destroy({ where: { isDeleted: true }, transaction });
        }
        return total;
      });
    },
    repositories: {
      products: repository(Product),
      orders: repository(Order),
      users: {
        ...repository(User),
        async findByEmail(email) {
          return plain(await User.findOne({ where: { ...active, email } }));
        },
      },
    },
  };
}
