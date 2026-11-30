import { mongoUp } from '../db/mongo.js';

export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

const DB_ERRORS = new Set([
  'ECONNREFUSED',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
  'ER_BAD_DB_ERROR',
  'ER_ACCESS_DENIED_ERROR',
  'POOL_CLOSED',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

const MENSAJES_BASE = {
  tidb: 'Servicio temporalmente no disponible: no pudimos conectar con TiDB. Tus datos locales siguen a salvo.',
  mongodb:
    'No pudimos conectar con MongoDB. El historial no está disponible temporalmente. Tus datos críticos siguen a salvo.',
};

function inferirBase(err) {
  if (err?.base) return err.base;
  const codigo = String(err?.code || '');
  const mensaje = String(err?.message || '');
  if (codigo.includes('MONGO') || /mongo/i.test(mensaje)) return 'mongodb';
  return 'tidb';
}

function esErrorDB(err) {
  const mensaje = String(err.message || '');
  return (
    DB_ERRORS.has(err.code) ||
    mensaje.includes('Tiempo de espera') ||
    mensaje.includes('connect') ||
    mensaje.includes('Connection')
  );
}

export function errorHandler(err, req, res, _next) {
  console.error('[ERROR]', req.method, req.path, '-', err.message);

  if (err.status) {
    const base = err.status === 503 ? inferirBase(err) : err.base || null;
    return res.status(err.status).json({
      error: err.message,
      code: err.code || 'ERROR',
      ...(base ? { base } : {}),
      degradado: base === 'mongodb' || !mongoUp(),
    });
  }

  if (esErrorDB(err)) {
    const base = inferirBase(err);
    return res.status(503).json({
      error: MENSAJES_BASE[base],
      code: base === 'mongodb' ? 'MONGO_NO_DISPONIBLE' : 'TIDB_NO_DISPONIBLE',
      base,
      degradado: true,
    });
  }

  return res.status(500).json({
    error: 'Algo salió mal. Intenta de nuevo.',
    code: 'ERROR_INTERNO',
    degradado: !mongoUp(),
  });
}

export function httpError(status, message, code, base = null) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  if (base) err.base = base;
  return err;
}
