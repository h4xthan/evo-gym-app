import { Router } from 'express';
import { tidbQuery } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { AnalisisTecnica } from '../db/models.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);

function texto(valor, max = 120) {
  return String(valor ?? '').trim().slice(0, max);
}

function numero(valor, max = 100000) {
  const n = Number(valor);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
}

function limpiarFallas(fallas) {
  if (!Array.isArray(fallas)) return [];
  return fallas.slice(0, 10).map((f) => ({
    codigo: texto(f?.codigo, 40),
    mensaje: texto(f?.mensaje, 240),
    repeticiones: numero(f?.repeticiones, 1000),
    porcentaje: numero(f?.porcentaje, 100),
    severidad: texto(f?.severidad, 20) || 'baja',
  }));
}

function limpiarRepeticiones(repeticiones) {
  if (!Array.isArray(repeticiones)) return [];
  return repeticiones.slice(0, 200).map((rep) => ({
    numero: numero(rep?.numero, 1000),
    valida: Boolean(rep?.valida),
    puntaje: numero(rep?.puntaje, 100),
    duracion: numero(rep?.duracion ?? rep?.duracion_seg, 3600),
    duracion_seg: numero(rep?.duracion_seg ?? rep?.duracion, 3600),
    codigos: Array.isArray(rep?.codigos)
      ? rep.codigos.slice(0, 5).map((codigo) => texto(codigo, 40)).filter(Boolean)
      : [],
    notas: Array.isArray(rep?.notas)
      ? rep.notas.slice(0, 3).map((nota) => texto(nota, 240)).filter(Boolean)
      : [],
  }));
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    if (!mongoUp()) {
      return res.json({
        analisis: [],
        degradado: true,
        base: 'mongodb',
        historial_disponible: false,
      });
    }
    const ejercicioId = Number(req.query.ejercicio_id);
    const filtro = { usuario_id: req.usuario.id };
    if (ejercicioId) filtro.ejercicio_id = ejercicioId;
    const analisis = await AnalisisTecnica.find(filtro)
      .sort({ fecha: -1 })
      .limit(30)
      .lean();
    res.json({ analisis, degradado: false, historial_disponible: true });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoUp()) {
      throw httpError(
        503,
        'Historial no disponible temporalmente.',
        'MONGO_NO_DISPONIBLE',
        'mongodb',
      );
    }
    const analisis = await AnalisisTecnica.findOne({
      analisis_id: req.params.id,
      usuario_id: req.usuario.id,
    }).lean();
    if (!analisis) {
      throw httpError(404, 'No encontramos ese análisis.', 'ANALISIS_NO_ENCONTRADO');
    }
    res.json({ analisis, degradado: false });
  }),
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    if (!mongoUp()) {
      throw httpError(
        503,
        'Historial no disponible temporalmente.',
        'MONGO_NO_DISPONIBLE',
        'mongodb',
      );
    }
    const body = req.body || {};
    const analisisId = texto(body.analisis_id, 64);
    const ejercicioId = Number(body.ejercicio_id);
    if (!analisisId || !ejercicioId) {
      throw httpError(400, 'Faltan datos del análisis.', 'DATOS_INCOMPLETOS');
    }
    const filas = await tidbQuery(
      `SELECT id, nombre, grupo_muscular, equipo, categoria FROM ejercicios WHERE id = ? LIMIT 1`,
      [ejercicioId],
    );
    const ejercicio = filas[0];
    if (!ejercicio || ejercicio.categoria === 'personalizado') {
      throw httpError(400, 'Ese ejercicio no tiene análisis de técnica.', 'EJERCICIO_NO_ANALIZABLE');
    }
    const fecha = new Date(body.fecha || Date.now());
    const datos = {
      analisis_id: analisisId,
      usuario_id: req.usuario.id,
      ejercicio_id: ejercicio.id,
      ejercicio_nombre: texto(ejercicio.nombre),
      grupo_muscular: texto(ejercicio.grupo_muscular),
      equipo: texto(ejercicio.equipo),
      patron: texto(body.patron, 40),
      vista: texto(body.vista, 20),
      fecha: Number.isNaN(fecha.getTime()) ? new Date() : fecha,
      duracion_seg: numero(body.duracion_seg, 3600),
      repeticiones: numero(body.repeticiones, 1000),
      repeticiones_detectadas: numero(body.repeticiones_detectadas ?? body.repeticiones, 1000),
      repeticiones_detalle: limpiarRepeticiones(body.repeticiones_detalle),
      limitado: Boolean(body.limitado),
      visibilidad_pct: numero(body.visibilidad_pct, 100),
      precision_pct: numero(body.precision_pct, 100),
      confiabilidad: texto(body.confiabilidad, 20) || 'media',
      fallas: limpiarFallas(body.fallas),
      mensajes: Array.isArray(body.mensajes)
        ? body.mensajes.slice(0, 10).map((m) => texto(m, 240)).filter(Boolean)
        : [],
      modelo_version: texto(body.modelo_version, 40) || 'pose-lite-v1',
      sincronizado_desde: texto(body.sincronizado_desde, 20) || 'online',
    };
    const existente = await AnalisisTecnica.findOne({
      analisis_id: analisisId,
      usuario_id: req.usuario.id,
    }).lean();
    if (existente) {
      return res.status(200).json({
        analisis: existente,
        degradado: false,
        idempotente: true,
      });
    }
    const analisis = await AnalisisTecnica.create(datos);
    res.status(201).json({ analisis, degradado: false, idempotente: false });
  }),
);

export default router;
