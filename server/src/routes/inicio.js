import { Router } from 'express';
import { tidbQuery } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { FeedActividad } from '../db/models.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { calcularRacha } from '../services/racha.js';
import { obtenerRutinas } from '../services/rutinas.js';
import { ultimoRiesgo } from '../services/abandono.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const usuarioId = req.usuario.id;
    const usuarios = await tidbQuery('SELECT * FROM usuarios WHERE id = ? LIMIT 1', [
      usuarioId,
    ]);
    const usuario = usuarios[0];
    delete usuario.hash;
    const racha = await calcularRacha(usuarioId);
    const rutinas = await obtenerRutinas(usuarioId);
    const rutinaHoy = rutinas[0] || null;

    const parejas = await tidbQuery(
      `SELECT p.companero_id, u.nombre, c.avisar_companero
       FROM parejas_responsabilidad p
       JOIN usuarios u ON u.id = p.companero_id
       LEFT JOIN consentimientos c ON c.usuario_id = p.companero_id
       WHERE p.usuario_id = ? AND p.activa = 1
       LIMIT 1`,
      [usuarioId],
    );
    let companero = null;
    if (parejas.length) {
      const p = parejas[0];
      const ahora = new Date();
      const hoyISO = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
      const hoy = await tidbQuery(
        `SELECT COUNT(*) AS n FROM resumen_sesion
         WHERE usuario_id = ? AND DATE(fecha_inicio) = ?`,
        [p.companero_id, hoyISO],
      );
      companero = {
        id: p.companero_id,
        nombre: p.nombre,
        entreno_hoy: Number(hoy[0]?.n || 0) > 0,
        consentimiento: Boolean(p.avisar_companero),
      };
    }

    const riesgo = (await ultimoRiesgo(usuarioId)) || {
      puntaje: 0,
      nivel: 'sin_datos',
      factores: [],
    };
    const nivel = riesgo.nivel;
    const mensajeRiesgo =
      nivel === 'medio'
        ? '¿DÍA COMPLICADO? Prueba una sesión de 10 min. Volver es avanzar.'
        : nivel === 'alto' || nivel === 'critico'
          ? 'Esta semana fue pesada. Retomar con calma también es avanzar.'
          : null;

    let feed = [];
    if (mongoUp()) {
      const visibles = [usuarioId];
      if (companero?.consentimiento) visibles.push(companero.id);
      feed = await FeedActividad.find({ usuario_id: { $in: visibles } })
        .sort({ fecha: -1 })
        .limit(3)
        .lean()
        .exec()
        .catch(() => []);
    }

    res.json({
      usuario,
      racha,
      entrenamiento_hoy: rutinaHoy,
      rutinas: rutinas.map((r) => ({
        id: r.id,
        nombre: r.nombre,
        total_ejercicios: r.total_ejercicios,
        total_series: r.total_series,
      })),
      companero,
      riesgo,
      mensaje_riesgo: mensajeRiesgo,
      mostrar_regreso: nivel === 'alto' || nivel === 'critico',
      feed,
      degradado: !mongoUp(),
    });
  }),
);

export default router;
