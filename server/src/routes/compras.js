import { Router } from 'express';
import { getPool, withTimeout } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { esPremium } from '../services/suscripciones.js';

const router = Router();
router.use(requireAuth);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const plan = req.body?.plan || 'premium';
    const monto = plan === 'premium' ? 149.0 : 0;
    let conn;
    try {
      conn = await withTimeout(getPool().getConnection(), 4000, 'conexión de compra');
      await withTimeout(conn.beginTransaction(), 4000, 'inicio de transacción');
      await withTimeout(
        conn.execute(
          `INSERT INTO suscripciones (usuario_id, plan, monto, estado)
           VALUES (?, ?, ?, 'activa')`,
          [req.usuario.id, plan, monto],
        ),
        4000,
        'registro de compra',
      );
      await withTimeout(conn.commit(), 4000, 'commit');
      res.status(201).json({
        ok: true,
        plan,
        monto,
        premium: await esPremium(req.usuario.id),
        degradado: !mongoUp(),
        mensaje:
          'Plan premium simulado activado. No se realizó ningún cobro real.',
      });
    } catch (err) {
      if (conn) await conn.rollback().catch(() => {});
      console.error('[Compras] transacción fallida:', err.message);
      return res.status(503).json({
        error:
          'La transacción no se completó y no se realizó ningún cobro. Intenta más tarde.',
        code: 'TRANSACCION_NO_COMPLETADA',
        base: 'tidb',
        degradado: true,
      });
    } finally {
      if (conn) conn.release();
    }
  }),
);

export default router;
