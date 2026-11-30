import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function firmarToken(usuario) {
  return jwt.sign({ id: usuario.id, email: usuario.email }, config.jwtSecret, {
    expiresIn: '2h',
  });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Sesión requerida', code: 'NO_AUTORIZADO' });
  }
  try {
    req.usuario = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return res
      .status(401)
      .json({ error: 'Tu sesión expiró. Vuelve a entrar.', code: 'TOKEN_INVALIDO' });
  }
}
