import { tidbQuery, tidbExecute } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { WorkoutLog, FeedActividad, EventoComportamiento } from '../db/models.js';
import { calcularRacha } from './racha.js';
import { httpError } from '../middleware/errors.js';

export function sqlDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function epley(peso, reps) {
  return Number(peso || 0) * (1 + Number(reps || 0) / 30);
}

function resumenDesdeFila(row) {
  const plan = Number(row.series_planificadas || 0);
  return {
    id: row.id,
    log_id: row.log_id,
    rutina_id: row.rutina_id,
    rutina_nombre: row.rutina_nombre,
    fecha_inicio: row.fecha_inicio,
    duracion_min: Number(row.duracion_min || 0),
    series_planificadas: plan,
    series_completadas: Number(row.series_completadas || 0),
    porcentaje_series: plan
      ? Math.round((Number(row.series_completadas || 0) / plan) * 100)
      : 0,
    volumen_total: Number(row.volumen_total || 0),
    prs: Number(row.prs || 0),
    modo: row.modo,
  };
}

async function datosUsuario(usuarioId) {
  const rows = await tidbQuery(
    'SELECT nombre, identidad FROM usuarios WHERE id = ? LIMIT 1',
    [usuarioId],
  );
  return rows[0] || {};
}

async function calcularPRs(usuarioId, inicio, ejercicios) {
  if (!mongoUp()) return { prs: 0, records: [], degradado: true };
  const records = [];
  for (const ejercicio of ejercicios) {
    if (!ejercicio.ejercicio_id) continue;
    const completadas = (ejercicio.series || []).filter(
      (s) => s.completada !== false && Number(s.peso_kg) > 0,
    );
    if (!completadas.length) continue;
    const mejorNuevo = Math.max(
      ...completadas.map((s) => epley(s.peso_kg, s.reps)),
    );
    const previos = await WorkoutLog.find({
      usuario_id: usuarioId,
      inicio: { $lt: inicio },
      'ejercicios.ejercicio_id': Number(ejercicio.ejercicio_id),
    })
      .lean()
      .exec();
    let mejorPrevio = 0;
    for (const log of previos) {
      for (const ex of log.ejercicios || []) {
        if (Number(ex.ejercicio_id) !== Number(ejercicio.ejercicio_id)) continue;
        for (const s of ex.series || []) {
          if (s.completada === false) continue;
          mejorPrevio = Math.max(mejorPrevio, epley(s.peso_kg, s.reps));
        }
      }
    }
    if (mejorPrevio > 0 && mejorNuevo > mejorPrevio + 0.01) {
      const mejorSerie = completadas.reduce((a, b) =>
        epley(a.peso_kg, a.reps) > epley(b.peso_kg, b.reps) ? a : b,
      );
      records.push({
        ejercicio_id: Number(ejercicio.ejercicio_id),
        nombre: ejercicio.nombre,
        kg: Number(mejorSerie.peso_kg),
        reps: Number(mejorSerie.reps),
        epley: Math.round(mejorNuevo * 10) / 10,
      });
    }
  }
  return { prs: records.length, records, degradado: false };
}

async function validarYNormalizar(ejercicios) {
  if (!Array.isArray(ejercicios) || ejercicios.length === 0) {
    throw httpError(400, 'La sesión no contiene ejercicios.', 'SESION_VACIA');
  }
  const ids = [...new Set(ejercicios.map((e) => Number(e.ejercicio_id)).filter(Boolean))];
  let catalogo = [];
  if (ids.length) {
    catalogo = await tidbQuery(
      `SELECT id, nombre, grupo_muscular FROM ejercicios WHERE id IN (${ids
        .map(() => '?')
        .join(',')})`,
      ids,
    );
  }
  const mapa = new Map(catalogo.map((e) => [Number(e.id), e]));
  for (const ejercicio of ejercicios) {
    if (!mapa.has(Number(ejercicio.ejercicio_id))) {
      throw httpError(
        400,
        `Ejercicio no válido o inexistente: ${ejercicio.nombre || ejercicio.ejercicio_id}`,
        'EJERCICIO_INVALIDO',
      );
    }
  }

  let completadas = 0;
  let volumen = 0;
  const normalizados = ejercicios.map((e) => {
    const info = mapa.get(Number(e.ejercicio_id));
    const series = (e.series || []).map((s) => ({
      tipo: s.tipo || 'Normal',
      reps: Number(s.reps || 0),
      peso_kg: Number(s.peso_kg || 0),
      rpe: s.rpe ? Number(s.rpe) : undefined,
      completada: s.completada !== false,
    }));
    for (const s of series) {
      if (s.completada) {
        completadas += 1;
        volumen += s.peso_kg * s.reps;
      }
    }
    return {
      ejercicio_id: Number(e.ejercicio_id),
      nombre: info?.nombre || e.nombre || 'Ejercicio',
      grupo_muscular: info?.grupo_muscular || e.grupo_muscular || 'Otro',
      series,
    };
  });
  const planificadas = normalizados.reduce((acc, e) => acc + e.series.length, 0);
  return { normalizados, planificadas, completadas, volumen };
}

async function guardarEnMongo(usuarioId, datos) {
  if (!mongoUp()) return false;
  const {
    log_id,
    rutina_id,
    rutina_nombre,
    inicio,
    duracion_min,
    modo,
    ejercicios,
    notas,
    sincronizado_desde,
    records,
    volumen,
    nombre_usuario,
  } = datos;
  try {
    await WorkoutLog.updateOne(
      { log_id, usuario_id: usuarioId },
      {
        $setOnInsert: {
          log_id,
          usuario_id: usuarioId,
          rutina_id: rutina_id || null,
          rutina_nombre,
          inicio,
          duracion_min: Number(duracion_min || 0),
          modo,
          ejercicios,
          notas,
          sincronizado_desde,
          records,
        },
      },
      { upsert: true },
    );

    const texto = `Completó ${rutina_nombre || 'su entrenamiento'} · ${Math.round(volumen)} kg de volumen`;
    const feed = await FeedActividad.countDocuments({ log_id, usuario_id: usuarioId });
    if (!feed) {
      await FeedActividad.create({
        log_id,
        usuario_id: usuarioId,
        nombre: nombre_usuario || 'EVO',
        tipo: 'entrenamiento',
        texto,
        fecha: inicio,
      });
    }

    const evento = await EventoComportamiento.countDocuments({ log_id, usuario_id: usuarioId });
    if (!evento) {
      await EventoComportamiento.create({
        log_id,
        usuario_id: usuarioId,
        tipo: 'sesion_registrada',
        detalle: { modo, volumen, duracion_min: Number(duracion_min || 0) },
      });
    }
    return true;
  } catch (err) {
    console.warn('[MongoDB] log no guardado:', err.message);
    return false;
  }
}

async function respuestaIdempotente(usuarioId, fila, datos) {
  const { ejercicios, inicio, volumen, nombre_usuario } = datos;
  const racha = await calcularRacha(usuarioId);
  let log = null;
  let logGuardado = false;
  if (mongoUp()) {
    log = await WorkoutLog.findOne({ log_id: fila.log_id, usuario_id: usuarioId })
      .lean()
      .exec()
      .catch(() => null);
    logGuardado = Boolean(log);
    if (!log) {
      const { normalizados } = await validarYNormalizar(ejercicios);
      const { records } = await calcularPRs(usuarioId, inicio, normalizados);
      logGuardado = await guardarEnMongo(usuarioId, {
        ...datos,
        ejercicios: normalizados,
        records,
        volumen,
        nombre_usuario,
      });
      log = await WorkoutLog.findOne({ log_id: fila.log_id, usuario_id: usuarioId })
      .lean()
      .exec()
      .catch(() => null);
      if (records.length && Number(fila.prs || 0) === 0) {
        await tidbExecute(
          'UPDATE resumen_sesion SET prs = ? WHERE log_id = ? AND usuario_id = ?',
          [records.length, fila.log_id, usuarioId],
        ).catch(() => {});
      }
    }
  }
  return {
    resumen: resumenDesdeFila(fila),
    racha,
    records: log?.records || [],
    hitos_nuevos: racha.hitos_nuevos || [],
    identidad: (await datosUsuario(usuarioId)).identidad || null,
    degradado: !mongoUp() || !logGuardado,
    log_guardado: logGuardado,
    idempotente: true,
  };
}

export async function registrarSesion(usuarioId, payload) {
  const {
    log_id,
    rutina_id,
    rutina_nombre,
    inicio,
    duracion_min,
    modo = 'completo',
    ejercicios = [],
    notas = '',
    sincronizado_desde = 'online',
  } = payload || {};

  if (!log_id || !/^[0-9a-fA-F-]{36}$/.test(String(log_id))) {
    throw httpError(400, 'log_id inválido (se espera un UUID).', 'LOG_ID_INVALIDO');
  }

  const fechaInicio = inicio ? new Date(inicio) : new Date();
  const usuario = await datosUsuario(usuarioId);
  const existente = await tidbQuery(
    'SELECT * FROM resumen_sesion WHERE log_id = ? AND usuario_id = ? LIMIT 1',
    [log_id, usuarioId],
  );
  if (existente.length) {
    return respuestaIdempotente(usuarioId, existente[0], {
      log_id,
      rutina_id,
      rutina_nombre,
      inicio: fechaInicio,
      duracion_min,
      modo,
      ejercicios,
      notas,
      sincronizado_desde,
      volumen: Number(existente[0].volumen_total || 0),
      nombre_usuario: usuario.nombre,
    });
  }

  const { normalizados, planificadas, completadas, volumen } =
    await validarYNormalizar(ejercicios);

  const { prs, records, degradado: prsDegradado } = await calcularPRs(
    usuarioId,
    fechaInicio,
    normalizados,
  );

  let nombreRutina = rutina_nombre || '';
  if (!nombreRutina && rutina_id) {
      const rows = await tidbQuery(
        'SELECT nombre FROM rutinas WHERE id = ? AND (usuario_id = ? OR usuario_id IS NULL) LIMIT 1',
        [rutina_id, usuarioId],
      );

    nombreRutina = rows[0]?.nombre || '';
  }

  let result;
  try {
    result = await tidbExecute(
      `INSERT INTO resumen_sesion
        (usuario_id, log_id, rutina_id, rutina_nombre, fecha_inicio, duracion_min,
         series_planificadas, series_completadas, volumen_total, prs, modo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        usuarioId,
        log_id,
        rutina_id || null,
        nombreRutina,
        sqlDate(fechaInicio),
        Number(duracion_min || 0),
        planificadas,
        completadas,
        Math.round(volumen * 100) / 100,
        prs,
        modo,
      ],
    );
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      const fila = await tidbQuery(
        'SELECT * FROM resumen_sesion WHERE log_id = ? AND usuario_id = ? LIMIT 1',
        [log_id, usuarioId],
      );
      if (fila.length) {
        return respuestaIdempotente(usuarioId, fila[0], {
          log_id,
          rutina_id,
          rutina_nombre: nombreRutina,
          inicio: fechaInicio,
          duracion_min,
          modo,
          ejercicios,
          notas,
          sincronizado_desde,
          volumen,
          nombre_usuario: usuario.nombre,
        });
      }
    }
    throw err;
  }

  const logGuardado = await guardarEnMongo(usuarioId, {
    log_id,
    rutina_id,
    rutina_nombre: nombreRutina,
    inicio: fechaInicio,
    duracion_min,
    modo,
    ejercicios: normalizados,
    notas,
    sincronizado_desde,
    records,
    volumen,
    nombre_usuario: usuario.nombre,
  });

  await tidbExecute(
    `UPDATE intervenciones SET usuario_regreso = 1
     WHERE id = (
       SELECT id FROM (
         SELECT id FROM intervenciones
         WHERE usuario_id = ? AND usuario_regreso = 0
         ORDER BY fecha DESC LIMIT 1
       ) AS ultima
     )`,
    [usuarioId],
  ).catch(() => {});

  const racha = await calcularRacha(usuarioId);
  const filas = await tidbQuery('SELECT * FROM resumen_sesion WHERE id = ? LIMIT 1', [
    result.insertId,
  ]);

  return {
    resumen: resumenDesdeFila(filas[0]),
    racha,
    records,
    hitos_nuevos: racha.hitos_nuevos || [],
    identidad: usuario.identidad || null,
    degradado: !mongoUp() || prsDegradado || !logGuardado,
    log_guardado: logGuardado,
  };
}

export async function obtenerResumen(usuarioId, logId) {
  const rows = await tidbQuery(
    'SELECT * FROM resumen_sesion WHERE log_id = ? AND usuario_id = ? LIMIT 1',
    [logId, usuarioId],
  );
  if (!rows.length) throw httpError(404, 'Resumen no encontrado.', 'NO_ENCONTRADO');
  let log = null;
  if (mongoUp()) {
    log = await WorkoutLog.findOne({ log_id: logId, usuario_id: usuarioId })
      .lean()
      .exec()
      .catch(() => null);
  }
  const racha = await calcularRacha(usuarioId);
  const usuario = await datosUsuario(usuarioId);
  return {
    resumen: resumenDesdeFila(rows[0]),
    racha,
    records: log?.records || [],
    identidad: usuario.identidad || null,
    log,
    degradado: !mongoUp() || !log,
    historial_disponible: Boolean(log),
    pendiente: !log,
  };
}
