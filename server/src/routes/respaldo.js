import { Router } from 'express';
import { mongoUp } from '../db/mongo.js';
import { tidbQuery } from '../db/tidb.js';
import {
  AnalisisTecnica,
  EjercicioPersonalizado,
  EventoComportamiento,
  FeedActividad,
  MensajeCompanero,
  MetricaCorporal,
  WorkoutLog,
} from '../db/models.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const usuarioId = req.usuario.id;
    const [
      perfil,
      suscripciones,
      parejas,
      rachas,
      hitos,
      resumenes,
      riesgo,
      intervenciones,
      consentimientos,
      rutinas,
      rutinaEjercicios,
      ejerciciosCreados,
    ] = await Promise.all([
      tidbQuery(
        `SELECT id, email, nombre, objetivo, nivel, meta_semanal, dias_entreno,
                hora_planificada, identidad, creado_en
         FROM usuarios WHERE id = ? LIMIT 1`,
        [usuarioId],
      ),
      tidbQuery('SELECT * FROM suscripciones WHERE usuario_id = ? ORDER BY creado_en DESC', [
        usuarioId,
      ]),
      tidbQuery(
        `SELECT p.*, u.nombre AS companero_nombre
         FROM parejas_responsabilidad p
         JOIN usuarios u ON u.id = p.companero_id
         WHERE p.usuario_id = ? OR p.companero_id = ?
         ORDER BY p.creado_en DESC`,
        [usuarioId, usuarioId],
      ),
      tidbQuery('SELECT * FROM rachas WHERE usuario_id = ? LIMIT 1', [usuarioId]),
      tidbQuery(
        `SELECT h.*, t.nombre AS titulo, t.semanas_requeridas
         FROM hitos h JOIN titulos t ON t.id = h.titulo_id
         WHERE h.usuario_id = ? ORDER BY h.fecha DESC`,
        [usuarioId],
      ),
      tidbQuery(
        'SELECT * FROM resumen_sesion WHERE usuario_id = ? ORDER BY fecha_inicio DESC',
        [usuarioId],
      ),
      tidbQuery(
        'SELECT * FROM riesgo_abandono WHERE usuario_id = ? ORDER BY fecha DESC',
        [usuarioId],
      ),
      tidbQuery(
        'SELECT * FROM intervenciones WHERE usuario_id = ? ORDER BY fecha DESC',
        [usuarioId],
      ),
      tidbQuery('SELECT * FROM consentimientos WHERE usuario_id = ? LIMIT 1', [usuarioId]),
      tidbQuery('SELECT * FROM rutinas WHERE usuario_id = ? ORDER BY creado_en DESC', [usuarioId]),
      tidbQuery(
        `SELECT re.* FROM rutina_ejercicios re
         JOIN rutinas r ON r.id = re.rutina_id
         WHERE r.usuario_id = ? ORDER BY re.rutina_id, re.orden`,
        [usuarioId],
      ),
      tidbQuery('SELECT * FROM ejercicios WHERE creado_por = ? ORDER BY id DESC', [usuarioId]),
    ]);

    if (!perfil.length) {
      throw httpError(404, 'No encontramos tu perfil para generar el respaldo.', 'NO_ENCONTRADO');
    }

    const tidb = {
      perfil: perfil[0],
      suscripciones,
      parejas_responsabilidad: parejas,
      rachas: rachas[0] || null,
      hitos,
      resumen_sesion: resumenes,
      riesgo_abandono: riesgo,
      intervenciones,
      consentimientos: consentimientos[0] || null,
      rutinas,
      rutina_ejercicios: rutinaEjercicios,
      ejercicios: ejerciciosCreados,
    };

    const mongodb = {};
    let historialDisponible = false;
    if (mongoUp()) {
      try {
        const [
          workoutLogs,
          ejerciciosPersonalizados,
          feedActividad,
          mensajesCompaneros,
          eventosComportamiento,
          metricasCorporales,
          analisisTecnica,
        ] = await Promise.all([
          WorkoutLog.find({ usuario_id: usuarioId }).lean().exec(),
          EjercicioPersonalizado.find({ usuario_id: usuarioId }).lean().exec(),
          FeedActividad.find({ usuario_id: usuarioId }).sort({ fecha: -1 }).lean().exec(),
          MensajeCompanero.find({
            $or: [{ de_usuario_id: usuarioId }, { para_usuario_id: usuarioId }],
          })
            .sort({ fecha: -1 })
            .lean()
            .exec(),
          EventoComportamiento.find({ usuario_id: usuarioId }).sort({ fecha: -1 }).lean().exec(),
          MetricaCorporal.find({ usuario_id: usuarioId }).sort({ fecha: -1 }).lean().exec(),
          AnalisisTecnica.find({ usuario_id: usuarioId }).sort({ fecha: -1 }).lean().exec(),
        ]);
        Object.assign(mongodb, {
          workout_logs: workoutLogs,
          ejercicios_personalizados: ejerciciosPersonalizados,
          feed_actividad: feedActividad,
          mensajes_companeros: mensajesCompaneros,
          eventos_comportamiento: eventosComportamiento,
          metricas_corporales: metricasCorporales,
          analisis_tecnica: analisisTecnica,
        });
        historialDisponible = true;
      } catch (err) {
        throw httpError(
          503,
          'El respaldo de MongoDB no está disponible temporalmente.',
          'MONGO_NO_DISPONIBLE',
          'mongodb',
        );
      }
    }

    res.json({
      formato: 'evo-respaldo-v1',
      generado_en: new Date().toISOString(),
      usuario_id: usuarioId,
      origenes: {
        tidb: true,
        mongodb: mongoUp(),
      },
      degradado: !mongoUp(),
      historial_disponible: historialDisponible,
      aviso: mongoUp()
        ? null
        : 'MongoDB no está disponible; el respaldo incluye sólo los datos críticos de TiDB.',
      tidb,
      mongodb,
    });
  }),
);

export default router;
