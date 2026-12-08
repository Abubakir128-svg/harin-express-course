const allowedOrigins = new Set(['http://localhost:5173', 'http://localhost:3000']);

export function cors(req, res, next) {
  res.vary('Origin');
  const origin = req.get('Origin');
  if (!allowedOrigins.has(origin)) return next();

  res.set('Access-Control-Allow-Origin', origin);
  if (req.method === 'OPTIONS' && req.get('Access-Control-Request-Method')) {
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.status(204).end();
  }
  next();
}
