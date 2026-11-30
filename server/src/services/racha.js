import { tidbQuery, tidbExecute } from '../db/tidb.js';

export const TITULOS = [
  { nombre: 'Iniciado', semanas: 1 },
  { nombre: 'Constante', semanas: 4 },
  { nombre: 'Disciplinado', semanas: 8 },
  { nombre: 'Imparable', semanas: 12 },
  { nombre: 'EVO', semanas: 24 },
];

export function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

export function mondayOf(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function weekKey(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  const week =
    1 +
    Math.round(
      ((d.getTime() - week1.getTime()) / 86400000 -
        3 +
        ((week1.getDay() + 6) % 7)) /
        7,
    );
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function parseDate(value) {
  if (value instanceof Date) return value;
  if (typeof value === 'string') return new Date(value.replace(' ', 'T'));
  return new Date(value);
}

export async function getMetaSemanal(usuarioId) {
  const rows = await tidbQuery(
    'SELECT meta_semanal FROM usuarios WHERE id = ? LIMIT 1',
    [usuarioId],
  );
  return rows[0]?.meta_semanal || 3;
}

export async function conteoSemanal(usuarioId, weeks = 52) {
  const desde = addDays(mondayOf(), -7 * weeks);
  const rows = await tidbQuery(
    `SELECT fecha_inicio FROM resumen_sesion
     WHERE usuario_id = ? AND fecha_inicio >= ?
     ORDER BY fecha_inicio ASC`,
    [usuarioId, desde.toISOString().slice(0, 19).replace('T', ' ')],
  );
  const counts = new Map();
  for (const row of rows) {
    const key = weekKey(parseDate(row.fecha_inicio));
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

export function nivelTitulo(rachaActual) {
  let actual = null;
  let siguiente = TITULOS[0];
  for (const t of TITULOS) {
    if (rachaActual >= t.semanas) actual = t;
    else {
      siguiente = t;
      break;
    }
  }
  if (!actual) siguiente = TITULOS[0];
  if (rachaActual >= TITULOS[TITULOS.length - 1].semanas) siguiente = null;
  return { actual, siguiente };
}

export async function actualizarHitos(usuarioId, rachaActual, metaSemanal) {
  const nuevos = [];
  for (const t of TITULOS) {
    if (rachaActual < t.semanas) continue;
    const tituloRows = await tidbQuery(
      'SELECT id FROM titulos WHERE nombre = ? LIMIT 1',
      [t.nombre],
    );
    let tituloId = tituloRows[0]?.id;
    if (!tituloId) {
      const result = await tidbExecute(
        'INSERT INTO titulos (nombre, semanas_requeridas) VALUES (?, ?)',
        [t.nombre, t.semanas],
      );
      tituloId = result.insertId;
    }
    const result = await tidbExecute(
      `INSERT IGNORE INTO hitos (usuario_id, titulo_id, sesiones_semana)
       VALUES (?, ?, ?)`,
      [usuarioId, tituloId, t.semanas * metaSemanal],
    );
    if (result.affectedRows > 0) nuevos.push(t.nombre);
  }
  return nuevos;
}

export async function calcularRacha(usuarioId, { persist = true } = {}) {
  const meta = await getMetaSemanal(usuarioId);
  const rows = await tidbQuery(
    'SELECT * FROM rachas WHERE usuario_id = ? LIMIT 1',
    [usuarioId],
  );
  const actual = rows[0] || {
    semanas_cumplidas: 0,
    racha_actual: 0,
    racha_maxima: 0,
    gracia_usada_semana: null,
    en_pausa: 0,
  };
  const counts = await conteoSemanal(usuarioId);
  const currentKey = weekKey();
  const currentCount = counts.get(currentKey) || 0;
  const previousKey = weekKey(addDays(mondayOf(), -7));
  const previousCount = counts.get(previousKey) || 0;
  let graciaUsada = actual.gracia_usada_semana;
  if (meta > 1 && previousCount === meta - 1 && graciaUsada !== previousKey) {
    graciaUsada = previousKey;
  }
  const graciaDisponible = graciaUsada !== currentKey;

  const cumple = (count) => count >= meta || (meta > 1 && count === meta - 1);

  let streak = 0;
  if (currentCount >= meta) {
    streak = 1;
    for (let i = 1; i < 52; i += 1) {
      const key = weekKey(addDays(mondayOf(), -7 * i));
      if (cumple(counts.get(key) || 0)) streak += 1;
      else break;
    }
  } else {
    for (let i = 1; i < 52; i += 1) {
      const key = weekKey(addDays(mondayOf(), -7 * i));
      if (cumple(counts.get(key) || 0)) streak += 1;
      else break;
    }
  }

  if (actual.en_pausa) {
    streak = Math.max(streak, actual.racha_actual || 0);
  }

  const semanasCumplidas = [...counts.values()].filter(cumple).length;
  const rachaMaxima = Math.max(actual.racha_maxima || 0, streak);
  const result = {
    semanas_cumplidas: semanasCumplidas,
    racha_actual: streak,
    racha_maxima: rachaMaxima,
    sesiones_semana: currentCount,
    meta_semanal: meta,
    gracia_disponible: graciaDisponible,
    gracia_usada_semana: graciaUsada,
    en_pausa: actual.en_pausa ? 1 : 0,
    semana_iso: currentKey,
  };

  if (persist) {
    await tidbExecute(
      `INSERT INTO rachas
        (usuario_id, semanas_cumplidas, racha_actual, racha_maxima, gracia_usada_semana, en_pausa, semana_iso)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         semanas_cumplidas = VALUES(semanas_cumplidas),
         racha_actual = VALUES(racha_actual),
         racha_maxima = VALUES(racha_maxima),
         gracia_usada_semana = VALUES(gracia_usada_semana),
         en_pausa = VALUES(en_pausa),
         semana_iso = VALUES(semana_iso)`,
      [
        usuarioId,
        semanasCumplidas,
        streak,
        rachaMaxima,
        graciaUsada,
        actual.en_pausa ? 1 : 0,
        currentKey,
      ],
    );
  }

  const { actual: titulo, siguiente } = nivelTitulo(streak);
  return {
    ...result,
    titulo: titulo?.nombre || 'Iniciado',
    siguiente_titulo: siguiente?.nombre || null,
    siguiente_meta_semanas: siguiente?.semanas || null,
    sesiones_para_siguiente: siguiente
      ? Math.max(0, (siguiente.semanas - streak) * meta)
      : 0,
    hitos_nuevos: persist ? await actualizarHitos(usuarioId, streak, meta) : [],
  };
}
