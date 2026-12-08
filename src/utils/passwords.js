import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const keyLength = 32;

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, keyLength);
  return `${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password, hash) {
  if (typeof hash !== 'string' || !/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(hash)) return false;
  const [salt, expected] = hash.split(':');
  const actual = await derive(password, salt, keyLength);
  return timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}
