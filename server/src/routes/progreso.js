import { Router } from 'express';
import { tidbQuery } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { WorkoutLog, MetricaCorporal } from '../db/models.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { mondayOf, addDays, weekKey, parseDate } from '../services/racha.js';
import { epley } from '../services/sesiones.js';

const router = Router();
router.use(requireAuth);

const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];

function etiquetaSemana(monday) {
  const sunday = addDays(monday, 6);
  return `${String(monday.getDate()).padStart(2, '0')} ${MESES[monday.getMonth()]} – ${String(sunday.getDate()).padStart(2, '0')} ${MESES[sunday.getMonth()]}`;
}

async function volumenSemanal(usuarioId) {
  const desde = addDays(mondayOf(), -7 * 8);
  const rows = await tidbQuery(
    `SELECT fecha_inicio, volumen_total FROM resumen_sesion
     WHERE usuario_id = ? AND fecha_inicio >= ? ORDER BY fecha_inicio ASC`,
    [usuarioId, desde.toISOString().slice(0, 19).replace('T', ' ')],
  );
  const acumulado = new Map();
  for (const row of rows) {
    const key = weekKey(parseDate(row.fecha_inicio));
    acumulado.set(key, (acumulado.get(key) || 0) + Number(row.volumen_total || 0));
  }
  const semanas = [];
  for (let i = 3; i >= 0; i -= 1) {
    const monday = addDays(mondayOf(), -7 * i);
    const key = weekKey(monday);
    semanas.push({
      semana: key,
      etiqueta: etiquetaSemana(monday),
      volumen: Math.round(acumulado.get(key) || 0),
    });
  }
  const primero = semanas[0]?.volumen || 0;
  const ultimo = semanas[semanas.length - 1]?.volumen || 0;
  const variacion = primero > 0 ? Math.round(((ultimo - primero) / primero) * 100) : 0;
  return { semanas, variacion };
}

async function datosMongo(usuarioId) {
  if (!mongoUp()) return null;
  try {
    const logs = await WorkoutLog.find({ usuario_id: usuarioId })
      .sort({ inicio: 1 })
      .lean()
      .exec();
    const progresoPorEjercicio = new Map();
    const marcas = new Map();
    const hace28 = new Date(Date.now() - 28 * 86400000);
    const balance = new Map();

    for (const log of logs) {
      for (const ex of log.ejercicios || []) {
        const completadas = (ex.series || []).filter(
          (s) => s.completada !== false && Number(s.peso_kg) > 0,
        );
        if (!completadas.length) continue;
        const maxPeso = Math.max(...completadas.map((s) => Number(s.peso_kg)));
        const mejor = completadas.reduce((a, b) =>
          epley(a.peso_kg, a.reps) > epley(b.peso_kg, b.reps) ? a : b,
        );
        const marca = marcas.get(ex.nombre);
        if (!marca || epley(mejor.peso_kg, mejor.reps) > marca.epley) {
          marcas.set(ex.nombre, {
            nombre: ex.nombre,
            grupo_muscular: ex.grupo_muscular,
            kg: maxPeso,
            reps: mejor.reps,
            epley: Math.round(epley(mejor.peso_kg, mejor.reps) * 10) / 10,
            fecha: log.inicio,
          });
        }
        if (!progresoPorEjercicio.has(ex.nombre)) {
          progresoPorEjercicio.set(ex.nombre, []);
        }
        progresoPorEjercicio.get(ex.nombre).push({ fecha: log.inicio, kg: maxPeso });
        if (new Date(log.inicio) >= hace28) {
          const volumen = completadas.reduce(
            (acc, s) => acc + Number(s.peso_kg) * Number(s.reps),
            0,
          );
          const grupo = ex.grupo_muscular || 'Otro';
          balance.set(grupo, (balance.get(grupo) || 0) + volumen);
        }
      }
    }

    const totalBalance = [...balance.values()].reduce((a, b) => a + b, 0) || 1;
    const bodyBalance = [...balance.entries()]
      .map(([grupo, volumen]) => ({
        grupo,
        volumen: Math.round(volumen),
        porcentaje: Math.round((volumen / totalBalance) * 100),
      }))
      .sort((a, b) => b.volumen - a.volumen);

    const prs = [...marcas.values()]
      .sort((a, b) => b.epley - a.epley)
      .slice(0, 4);

    let ejercicioEvolucion = { nombre: null, puntos: [] };
    for (const [nombre, puntos] of progresoPorEjercicio.entries()) {
      if (puntos.length > ejercicioEvolucion.puntos.length) {
        ejercicioEvolucion = { nombre, puntos };
      }
    }

    const metricas = await MetricaCorporal.find({ usuario_id: usuarioId })
      .sort({ fecha: 1 })
      .lean()
      .exec();
    const ultima = metricas[metricas.length - 1];
    const hace30 = metricas.find(
      (m) => new Date(m.fecha) >= new Date(Date.now() - 31 * 86400000),
    );
    const peso = ultima
      ? {
          valor: Number(ultima.peso_kg),
          variacion: hace30
            ? Math.round((Number(ultima.peso_kg) - Number(hace30.peso_kg)) * 10) / 10
            : 0,
          fecha: ultima.fecha,
        }
      : null;

    return {
      ejercicio: {
        nombre: ejercicioEvolucion.nombre,
        puntos: ejercicioEvolucion.puntos.slice(-8),
      },
      prs,
      balance: bodyBalance,
      peso,
    };
  } catch (err) {
    console.warn('[Progreso] Mongo degradado:', err.message);
    return null;
  }
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const usuarioId = req.usuario.id;
    const volumen = await volumenSemanal(usuarioId);
    const datos = await datosMongo(usuarioId);
    res.json({
      volumen,
      ejercicio: {
        nombre: datos?.ejercicio?.nombre || '',
        puntos: datos?.ejercicio?.puntos || [],
        mejor: datos?.ejercicio?.puntos?.length
          ? {
              desde: datos.ejercicio.puntos[0].kg,
              hasta: datos.ejercicio.puntos[datos.ejercicio.puntos.length - 1].kg,
            }
          : null,
      },
      records: datos?.prs || [],
      balance_muscular: datos?.balance || [],
      peso: datos?.peso || null,
      degradado: !mongoUp(),
      historial_disponible: Boolean(datos),
    });
  }),
);

export default router;
