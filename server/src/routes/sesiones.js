import { Router } from 'express';
import { registrarSesion, obtenerResumen } from '../services/sesiones.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const resultado = await registrarSesion(req.usuario.id, req.body);
    res.status(201).json(resultado);
  }),
);

router.get(
  '/:id/resumen',
  asyncHandler(async (req, res) => {
    res.json(await obtenerResumen(req.usuario.id, req.params.id));
  }),
);

export default router;
