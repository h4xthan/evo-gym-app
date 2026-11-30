import { Router } from 'express';
import { tidbExecute } from '../db/tidb.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';
import {
  calcularRiesgo,
  ultimoRiesgo,
  planVueltaSuave,
  INTERVENCIONES,
} from '../services/abandono.js';
import { calcularRacha } from '../services/racha.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const riesgo =
      (await ultimoRiesgo(req.usuario.id)) ||
      (await calcularRiesgo(req.usuario.id, { persist: false }));
    const racha = await calcularRacha(req.usuario.id);
    res.json({ ...riesgo, racha });
  }),
);

router.post(
  '/recalcular',
  asyncHandler(async (req, res) => {
    const riesgo = await calcularRiesgo(req.usuario.id);
    const racha = await calcularRacha(req.usuario.id);
    res.json({ ...riesgo, racha });
  }),
);

router.get(
  '/regreso',
  asyncHandler(async (req, res) => {
    const riesgo = await calcularRiesgo(req.usuario.id, { persist: false });
    const racha = await calcularRacha(req.usuario.id);
    const plan = await planVueltaSuave(req.usuario.id);
    res.json({
      ...riesgo,
      racha,
      plan,
      mensaje: 'ESTA SEMANA FUE PESADA… ¿Hacemos algo corto? Retomar con calma también es avanzar.',
    });
  }),
);

router.post(
  '/regreso/aceptar',
  asyncHandler(async (req, res) => {
    await tidbExecute('UPDATE rachas SET en_pausa = 1 WHERE usuario_id = ?', [
      req.usuario.id,
    ]);
    const riesgo = (await ultimoRiesgo(req.usuario.id)) || (await calcularRiesgo(req.usuario.id));
    const nivel = riesgo.nivel || 'bajo';
    const tipo =
      INTERVENCIONES[nivel] && INTERVENCIONES[nivel] !== 'ninguna'
        ? INTERVENCIONES[nivel]
        : 'sesion_minima';
    await tidbExecute(
      `INSERT INTO intervenciones (usuario_id, tipo, nivel, usuario_regreso)
       VALUES (?, ?, ?, 0)`,
      [req.usuario.id, tipo, nivel],
    );
    const plan = await planVueltaSuave(req.usuario.id);
    const racha = await calcularRacha(req.usuario.id);
    res.json({ ok: true, plan, racha });
  }),
);

router.post(
  '/regreso/ajustar',
  asyncHandler(async (req, res) => {
    const { meta_semanal } = req.body || {};
    if (meta_semanal !== undefined) {
      const meta = Number(meta_semanal);
      if (!Number.isInteger(meta) || meta < 1 || meta > 7) {
        throw httpError(400, 'La meta debe estar entre 1 y 7 sesiones.', 'META_INVALIDA');
      }
      await tidbExecute('UPDATE usuarios SET meta_semanal = ? WHERE id = ?', [
        meta,
        req.usuario.id,
      ]);
    }
    const riesgo = await calcularRiesgo(req.usuario.id);
    const racha = await calcularRacha(req.usuario.id);
    res.json({ ok: true, riesgo, racha });
  }),
);

export default router;
