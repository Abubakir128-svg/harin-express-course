import jwt from 'jsonwebtoken';

const claims = { issuer: 'harin-shop', audience: 'harin-local' };
const unauthorized = res => res.status(401).json({ error: 'Требуется авторизация' });

export function authHandlers(users, secret) {
  return {
    async login(req, res) {
      const user = await users.authenticate(req.body);
      if (!user) return res.status(401).json({ error: 'Неверный email или пароль' });
      const token = jwt.sign({}, secret, {
        ...claims, algorithm: 'HS256', subject: String(user.id), expiresIn: '1h',
      });
      return res.set('Cache-Control', 'no-store').json({ token, tokenType: 'Bearer' });
    },
    async requireUser(req, res, next) {
      const token = req.get('Authorization')?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
      if (!token) return unauthorized(res);
      let payload;
      try {
        payload = jwt.verify(token, secret, { ...claims, algorithms: ['HS256'] });
      } catch {
        return unauthorized(res);
      }
      if (!payload || !/^\d+$/.test(payload.sub ?? '')) return unauthorized(res);
      const user = await users.find(Number(payload.sub));
      if (!user) return unauthorized(res);
      req.user = user;
      next();
    },
  };
}
