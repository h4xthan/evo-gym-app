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

const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function isoLocal(fecha) {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function lunesDe(fecha) {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d;
}

function diasEntreno(texto) {
  return String(texto || '')
    .split(',')
    .map((s) => LETRAS.indexOf(s.trim().toUpperCase()))
    .filter((n) => n >= 0);
}

function parseRasgos(valor) {
  if (!valor) return [];
  if (Array.isArray(valor)) return valor;
  if (typeof valor === 'string') {
    try {
      return JSON.parse(valor);
    } catch {
      return [];
    }
  }
  return [];
}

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
    const rutinasMini = rutinas.map((r) => ({
      id: r.id,
      nombre: r.nombre,
      total_ejercicios: r.total_ejercicios,
      total_series: r.total_series,
    }));

    const hoy = new Date();
    const lunes = lunesDe(hoy);
    const hoyIdx = (hoy.getDay() + 6) % 7;
    const entrenamientoDias = diasEntreno(usuario.dias_entreno).sort((a, b) => a - b);

    const semana = LETRAS.map((letra, idx) => {
      const fecha = new Date(lunes);
      fecha.setDate(lunes.getDate() + idx);
      const esEntreno = entrenamientoDias.includes(idx);
      const pos = entrenamientoDias.indexOf(idx);
      const rutina = esEntreno && rutinasMini.length
        ? rutinasMini[pos % rutinasMini.length]
        : null;
      return {
        letra,
        fecha: isoLocal(fecha),
        es_entreno: esEntreno,
        es_hoy: idx === hoyIdx,
        rutina: rutina ? rutina.nombre : null,
        estado: idx < hoyIdx ? 'pasado' : idx === hoyIdx ? 'hoy' : 'futuro',
      };
    });

    const sesionesSemana = await tidbQuery(
      `SELECT DATE(fecha_inicio) AS dia FROM resumen_sesion
       WHERE usuario_id = ? AND DATE(fecha_inicio) BETWEEN ? AND ?`,
      [usuarioId, isoLocal(lunes), isoLocal(new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6))],
    );
    const diasHechos = new Set(
      sesionesSemana.map((s) => {
        const d = new Date(s.dia);
        return isoLocal(new Date(d.getTime() + d.getTimezoneOffset() * 60000));
      }),
    );
    for (const dia of semana) {
      dia.completado = diasHechos.has(dia.fecha);
    }

    const posHoy = entrenamientoDias.indexOf(hoyIdx);
    const rutinaHoy =
      (posHoy >= 0 && rutinasMini.length
        ? rutinasMini[posHoy % rutinasMini.length]
        : null) || rutinasMini[0] || null;

    const hace28 = new Date(hoy);
    hace28.setDate(hoy.getDate() - 28);
    const stats = await tidbQuery(
      `SELECT COALESCE(SUM(volumen_total), 0) AS volumen,
              COALESCE(SUM(series_completadas), 0) AS hechas,
              COALESCE(SUM(series_planificadas), 0) AS planificadas
       FROM resumen_sesion
       WHERE usuario_id = ? AND fecha_inicio >= ?`,
      [usuarioId, isoLocal(hace28)],
    );
    const st = stats[0] || {};
    const planificadas = Number(st.planificadas || 0);
    const estadisticas = {
      volumen_kg: Number(st.volumen || 0),
      estimulo: planificadas ? Math.round((Number(st.hechas || 0) / planificadas) * 100) : 0,
      sesiones_semana: semana.filter((d) => d.completado).length,
    };

    const clavePlan = String(usuario.nivel_asignado || usuario.nivel || 'principiante').toLowerCase();
    const planRows = await tidbQuery('SELECT * FROM planes WHERE clave = ? LIMIT 1', [
      clavePlan,
    ]);
    let plan = planRows[0] || null;
    if (plan) plan = { ...plan, rasgos: parseRasgos(plan.rasgos) };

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
      es_dia_entreno: posHoy >= 0,
      rutinas: rutinasMini,
      semana,
      estadisticas,
      plan,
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
