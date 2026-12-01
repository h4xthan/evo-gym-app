import { tidbQuery } from '../db/tidb.js';

export async function esPremium(usuarioId) {
  if (!usuarioId) return false;
  const filas = await tidbQuery(
    `SELECT estado FROM suscripciones
     WHERE usuario_id = ? ORDER BY id DESC LIMIT 1`,
    [usuarioId],
  );
  return filas[0]?.estado === 'activa';
}
