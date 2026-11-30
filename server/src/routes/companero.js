import { Router } from 'express';
import { tidbQuery, tidbExecute } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { FeedActividad, MensajeCompanero } from '../db/models.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';
import { calcularRacha, mondayOf } from '../services/racha.js';

const router = Router();
router.use(requireAuth);

export async function sesionesSemana(usuarioId) {
  const monday = mondayOf();
  const rows = await tidbQuery(
    `SELECT COUNT(*) AS n FROM resumen_sesion
     WHERE usuario_id = ? AND fecha_inicio >= ?`,
    [usuarioId, monday.toISOString().slice(0, 19).replace('T', ' ')],
  );
  return Number(rows[0]?.n || 0);
}

export async function sesionesHoy(usuarioId) {
  const ahora = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const hoy = `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
  const rows = await tidbQuery(
    `SELECT COUNT(*) AS n FROM resumen_sesion
     WHERE usuario_id = ? AND DATE(fecha_inicio) = ?`,
    [usuarioId, hoy],
  );
  return Number(rows[0]?.n || 0);
}

async function parejaActual(usuarioId) {
  const rows = await tidbQuery(
    `SELECT p.companero_id, u.nombre, u.meta_semanal, u.nivel, u.objetivo,
            c.avisar_companero
     FROM parejas_responsabilidad p
     JOIN usuarios u ON u.id = p.companero_id
     LEFT JOIN consentimientos c ON c.usuario_id = p.companero_id
     WHERE p.usuario_id = ? AND p.activa = 1 LIMIT 1`,
    [usuarioId],
  );
  return rows[0] || null;
}

async function sugerir(usuarioId) {
  const rows = await tidbQuery(
    `SELECT u.id, u.nombre, u.meta_semanal, u.nivel, u.objetivo
     FROM usuarios u
     WHERE u.id <> ?
       AND u.id NOT IN (
         SELECT companero_id FROM parejas_responsabilidad WHERE usuario_id = ? AND activa = 1
       )
      ORDER BY ABS(u.meta_semanal - (SELECT meta_semanal FROM usuarios WHERE id = ?)) ASC,
               CASE WHEN u.nivel = (SELECT nivel FROM usuarios WHERE id = ?) THEN 0 ELSE 1 END ASC
      LIMIT 3`,
    [usuarioId, usuarioId, usuarioId, usuarioId],
  );

  return rows;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const usuarioId = req.usuario.id;
    const pareja = await parejaActual(usuarioId);
    if (!pareja) {
      return res.json({
        pareja: null,
        sugerencia: await sugerir(usuarioId),
        degradado: !mongoUp(),
      });
    }
    const rachaPropia = await calcularRacha(usuarioId);
    const rachaCompanero = await calcularRacha(pareja.companero_id);
    const propias = await sesionesSemana(usuarioId);
    const suyas = await sesionesSemana(pareja.companero_id);
    const suyasHoy = await sesionesHoy(pareja.companero_id);

    let mensajes = [];
    let actividad = [];
    if (mongoUp()) {
      mensajes = await MensajeCompanero.find({
        $or: [
          { de_usuario_id: usuarioId, para_usuario_id: pareja.companero_id },
          { de_usuario_id: pareja.companero_id, para_usuario_id: usuarioId },
        ],
      })
        .sort({ fecha: -1 })
        .limit(12)
        .lean()
        .exec()
        .catch(() => []);
      mensajes.reverse();
      actividad = await FeedActividad.find({
        usuario_id: { $in: [usuarioId, pareja.companero_id] },
      })
        .sort({ fecha: -1 })
        .limit(6)
        .lean()
        .exec()
        .catch(() => []);
    }

    res.json({
      pareja: {
        id: pareja.companero_id,
        nombre: pareja.nombre,
        nivel: pareja.nivel,
        objetivo: pareja.objetivo,
        meta_semanal: pareja.meta_semanal,
        entreno_hoy: suyasHoy > 0,
        consentimiento: Boolean(pareja.avisar_companero),
        racha: rachaCompanero,
      },
      meta_compartida: {
        mi_semana: propias,
        su_semana: suyas,
        mi_meta: rachaPropia.meta_semanal,
        su_meta: rachaCompanero.meta_semanal,
        mi_racha: rachaPropia.racha_actual,
        su_racha: rachaCompanero.racha_actual,
      },
      mensajes,
      actividad,
      degradado: !mongoUp(),
    });
  }),
);

router.post(
  '/mensajes',
  asyncHandler(async (req, res) => {
    const { texto } = req.body || {};
    if (!texto || !String(texto).trim()) {
      throw httpError(400, 'El mensaje está vacío.', 'MENSAJE_VACIO');
    }
    const pareja = await parejaActual(req.usuario.id);
    if (!pareja) {
      throw httpError(400, 'Aún no tienes compañero de constancia.', 'SIN_PAREJA');
    }
    if (!mongoUp()) {
      return res.status(503).json({
        error: 'Los mensajes no están disponibles temporalmente.',
        code: 'MONGO_NO_DISPONIBLE',
        base: 'mongodb',
        degradado: true,
      });
    }
    const mensaje = await MensajeCompanero.create({
      de_usuario_id: req.usuario.id,
      para_usuario_id: pareja.companero_id,
      texto: String(texto).slice(0, 200),
    });
    res.status(201).json({ mensaje, degradado: false });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { companero_id } = req.body || {};
    if (!companero_id) {
      throw httpError(400, 'Elige un compañero.', 'COMPANERO_REQUERIDO');
    }
    if (Number(companero_id) === Number(req.usuario.id)) {
      throw httpError(400, 'No puedes ser tu propio compañero.', 'COMPANERO_INVALIDO');
    }
    const rows = await tidbQuery('SELECT id, nombre FROM usuarios WHERE id = ?', [
      companero_id,
    ]);
    if (!rows.length) {
      throw httpError(404, 'Ese usuario no existe.', 'NO_ENCONTRADO');
    }
    await tidbExecute(
      `UPDATE parejas_responsabilidad SET activa = 0
       WHERE (usuario_id IN (?, ?) OR companero_id IN (?, ?)) AND activa = 1`,
      [req.usuario.id, companero_id, req.usuario.id, companero_id],
    );
    await tidbExecute(
      `INSERT INTO parejas_responsabilidad (usuario_id, companero_id, activa)
       VALUES (?, ?, 1), (?, ?, 1)
       ON DUPLICATE KEY UPDATE activa = 1`,
      [req.usuario.id, companero_id, companero_id, req.usuario.id],
    );
    res.json({ ok: true, companero: rows[0] });
  }),
);

router.get(
  '/sugerencias',
  asyncHandler(async (req, res) => {
    res.json({ sugerencias: await sugerir(req.usuario.id) });
  }),
);

export default router;
