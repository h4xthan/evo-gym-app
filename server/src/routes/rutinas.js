import { Router } from 'express';
import { obtenerRutinas, crearRutina } from '../services/rutinas.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ rutinas: await obtenerRutinas(req.usuario.id) });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { nombre, descripcion, ejercicios } = req.body || {};
    if (!nombre || !String(nombre).trim()) {
      throw httpError(400, 'Ponle un nombre a tu rutina.', 'NOMBRE_REQUERIDO');
    }
    const id = await crearRutina(req.usuario.id, {
      nombre: String(nombre).trim(),
      descripcion,
      ejercicios: Array.isArray(ejercicios) ? ejercicios : [],
    });
    const rutinas = await obtenerRutinas(req.usuario.id);
    res.status(201).json({ rutina: rutinas.find((r) => r.id === id) });
  }),
);

export default router;
