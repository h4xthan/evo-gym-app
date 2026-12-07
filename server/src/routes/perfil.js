import { Router } from 'express';
import { tidbQuery, tidbExecute } from '../db/tidb.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';
import { calcularRacha } from '../services/racha.js';
import { ultimoRiesgo } from '../services/abandono.js';
import { esPremium } from '../services/suscripciones.js';

const router = Router();
router.use(requireAuth);

async function perfilCompleto(usuarioId) {
  const usuarios = await tidbQuery('SELECT * FROM usuarios WHERE id = ? LIMIT 1', [
    usuarioId,
  ]);
  if (!usuarios.length) throw httpError(404, 'Usuario no encontrado.', 'NO_ENCONTRADO');
  const u = usuarios[0];
  delete u.hash;
  const racha = await calcularRacha(usuarioId);
  const hitos = await tidbQuery(
    `SELECT t.nombre, t.semanas_requeridas, h.fecha
     FROM hitos h JOIN titulos t ON t.id = h.titulo_id
     WHERE h.usuario_id = ? ORDER BY t.semanas_requeridas ASC`,
    [usuarioId],
  );
  const suscripciones = await tidbQuery(
    `SELECT plan, monto, estado, creado_en FROM suscripciones
     WHERE usuario_id = ? ORDER BY id DESC LIMIT 1`,
    [usuarioId],
  );
  const consentRows = await tidbQuery(
    'SELECT avisar_companero, notificaciones FROM consentimientos WHERE usuario_id = ? LIMIT 1',
    [usuarioId],
  );
  const riesgo = await ultimoRiesgo(usuarioId);
  const premium = await esPremium(usuarioId);
  u.premium = premium;
  return {
    usuario: u,
    racha,
    titulos: hitos,
    premium,
    suscripcion: suscripciones[0] || null,
    consentimientos: consentRows[0] || { avisar_companero: 1, notificaciones: 1 },
    riesgo,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await perfilCompleto(req.usuario.id));
  }),
);

router.put(
  '/',
  asyncHandler(async (req, res) => {
    const campos = [
      'nombre',
      'objetivo',
      'nivel',
      'meta_semanal',
      'dias_entreno',
      'hora_planificada',
      'identidad',
      'nivel_asignado',
      'franja_horaria',
      'minutos_disponibles',
      'recordatorio',
      'onboarding_paso',
      'onboarding_completo',
    ];
    const sets = [];
    const params = [];
    for (const campo of campos) {
      if (req.body[campo] !== undefined) {
        sets.push(`${campo} = ?`);
        params.push(req.body[campo]);
      }
    }
    if (sets.length) {
      params.push(req.usuario.id);
      await tidbExecute(
        `UPDATE usuarios SET ${sets.join(', ')} WHERE id = ?`,
        params,
      );
    }
    if (req.body.consentimientos) {
      const c = req.body.consentimientos;
      await tidbExecute(
        `INSERT INTO consentimientos (usuario_id, avisar_companero, notificaciones)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE avisar_companero = VALUES(avisar_companero),
           notificaciones = VALUES(notificaciones)`,
        [
          req.usuario.id,
          c.avisar_companero ? 1 : 0,
          c.notificaciones ? 1 : 0,
        ],
      );
    }
    res.json(await perfilCompleto(req.usuario.id));
  }),
);

export default router;
