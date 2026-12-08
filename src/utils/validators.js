export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const text = (value, label) => {
  if (typeof value !== 'string' || value.trim().length === 0 || value.trim().length > 150) {
    throw new InputError(`${label}: нужна непустая строка длиной до 150 символов`);
  }
  return value.trim();
};

export function id(value) {
  const parsed = Number(value);
  if (!['number', 'string'].includes(typeof value) || !/^\d+$/.test(String(value)) || !Number.isSafeInteger(parsed) || parsed < 1) {
    throw new InputError('Идентификатор должен быть положительным целым числом');
  }
  return parsed;
}

export function email(value) {
  if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value.trim()) || value.length > 254) {
    throw new InputError('Проверьте адрес электронной почты');
  }
  return value.trim().toLowerCase();
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    throw new InputError('Пароль должен содержать от 8 до 128 символов');
  }
  return value;
}

const price = value => {
  if (!Number.isFinite(value) || value < 0) throw new InputError('Цена должна быть неотрицательным числом');
  return value;
};

function parse(body, partial, rules) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new InputError('Ожидается JSON-объект');
  const input = {};
  for (const [field, rule] of Object.entries(rules)) {
    if (!partial || Object.hasOwn(body, field)) input[field] = rule(body[field]);
  }
  return input;
}

export const productInput = (body, partial) => parse(body, partial, {
  name: value => text(value, 'Название'), price,
});

export const userInput = (body, partial) => parse(body, partial, {
  name: value => text(value, 'Имя'), email, password,
});

export const credentialsInput = body => parse(body, false, { email, password });

function orderItems(value) {
  if (!Array.isArray(value) || !value.length) throw new InputError('Заказ должен содержать позиции');
  return value.map(item => parse(item, false, { productId: id, quantity: id }));
}

export const orderInput = (body, partial) => parse(body, partial, {
  userId: id, items: orderItems, status: value => text(value ?? 'new', 'Статус'),
});
