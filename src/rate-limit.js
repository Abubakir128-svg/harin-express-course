import { performance } from 'node:perf_hooks';

export function rateLimit({ max = 5, windowMs = 10_000, now = () => performance.now() } = {}) {
  const clients = new Map();
  let nextSweep = 0;
  return (req, res, next) => {
    const time = now();
    const cutoff = time - windowMs;
    if (time >= nextSweep) {
      for (const [ip, timestamps] of clients) {
        if (timestamps.at(-1) <= cutoff) clients.delete(ip);
      }
      nextSweep = time + windowMs;
    }

    const active = (clients.get(req.ip) ?? []).filter(timestamp => timestamp > cutoff);
    if (active.length >= max) {
      const retryAfter = Math.ceil((active[0] + windowMs - time) / 1000);
      return res.set('Retry-After', String(retryAfter)).status(429).json({ error: 'Слишком много запросов' });
    }
    active.push(time);
    clients.set(req.ip, active);
    next();
  };
}
