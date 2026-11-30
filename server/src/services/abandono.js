import { tidbQuery, tidbExecute } from '../db/tidb.js';
import { clamp, parseDate } from './racha.js';

/**
 * Detección de abandono — port a JavaScript de deteccion_abandono.py.
 * Puntaje 0-100 = Σ (peso × riesgo normalizado 0-1).
 */
export const INDICADORES = [
  { clave: 'recencia', nombre: 'Recencia', peso: 30 },
  { clave: 'frecuencia', nombre: 'Frecuencia', peso: 25 },
  { clave: 'duracion', nombre: 'Duración', peso: 15 },
  { clave: 'completitud', nombre: 'Completitud', peso: 15 },
  { clave: 'horario', nombre: 'Horario', peso: 10 },
  { clave: 'social', nombre: 'Social', peso: 5 },
];

function minutosDelDia(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function horaAMinutos(hora = '18:00') {
  const [h, m] = String(hora).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function ahoraLocalSql() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function calcularFactores({ sesiones, meta, horaPlanificada, companeroActivo }) {
  const ahora = new Date();
  const hace14 = new Date(ahora.getTime() - 14 * 86400000);
  const hace42 = new Date(ahora.getTime() - 42 * 86400000);

  const ordenadas = [...sesiones].sort(
    (a, b) => parseDate(b.fecha_inicio) - parseDate(a.fecha_inicio),
  );
  const ultima = ordenadas[0];
  const diasSinEntrenar = ultima
    ? Math.max(0, Math.floor((ahora - parseDate(ultima.fecha_inicio)) / 86400000))
    : 999;

  const rRecencia = clamp((diasSinEntrenar - 7 / meta) / 6);

  const recientes = ordenadas.filter((s) => parseDate(s.fecha_inicio) >= hace14);
  const rFrecuencia = clamp(1 - recientes.length / (meta * 2));

  const previas = ordenadas.filter((s) => {
    const d = parseDate(s.fecha_inicio);
    return d >= hace42 && d < hace14;
  });
  const promedio = (arr) =>
    arr.length
      ? arr.reduce((acc, s) => acc + Number(s.duracion_min || 0), 0) / arr.length
      : 0;
  const durReciente = promedio(recientes);
  const durPrevia = promedio(previas);
  const rDuracion =
    durPrevia > 0 && durReciente > 0
      ? clamp((durPrevia - durReciente) / durPrevia / 0.5)
      : 0;

  const baseCompletitud = recientes.length ? recientes : ordenadas;
  const ratio = baseCompletitud.length
    ? baseCompletitud.reduce((acc, s) => {
        const plan = Number(s.series_planificadas || 0);
        return acc + (plan ? Number(s.series_completadas || 0) / plan : 0);
      }, 0) / baseCompletitud.length
    : 0.9;
  const rCompletitud = clamp((0.9 - ratio) / 0.4);

  let desviacionHoras = 0;
  if (recientes.length && horaPlanificada) {
    const plan = horaAMinutos(horaPlanificada);
    const diffs = recientes.map((s) => {
      const min = minutosDelDia(parseDate(s.fecha_inicio));
      const diff = Math.abs(min - plan) / 60;
      return Math.min(diff, 24 - diff);
    });
    desviacionHoras = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  }
  const rHorario = clamp(desviacionHoras / 4);
  const rSocial = companeroActivo === false ? 1 : 0;

  const valores = {
    recencia: rRecencia,
    frecuencia: rFrecuencia,
    duracion: rDuracion,
    completitud: rCompletitud,
    horario: rHorario,
    social: rSocial,
  };

  const detalle = {
    recencia: `${diasSinEntrenar === 999 ? 'Sin registros' : `${diasSinEntrenar} días sin entrenar`}`,
    frecuencia: `${recientes.length} sesiones en 14 días (meta ${meta}/semana)`,
    duracion:
      durPrevia > 0
        ? `Duración media ${Math.round(durReciente)} min vs ${Math.round(durPrevia)} min antes`
        : 'Sin periodo previo suficiente',
    completitud: `Completitud media ${Math.round(ratio * 100)} %`,
    horario: `Desviación media de ${desviacionHoras.toFixed(1)} h vs ${horaPlanificada}`,
    social: companeroActivo === false ? 'Tu compañero está inactivo' : 'Compañero activo',
  };

  const factores = INDICADORES.map((i) => ({
    ...i,
    riesgo: Number(valores[i.clave].toFixed(3)),
    aporte: Number((i.peso * valores[i.clave]).toFixed(1)),
    detalle: detalle[i.clave],
  }));

  const puntaje = Math.round(
    factores.reduce((acc, f) => acc + f.peso * f.riesgo, 0),
  );

  return {
    puntaje,
    diasSinEntrenar,
    totalSesiones: sesiones.length,
    sesiones14: recientes.length,
    factores,
    top: [...factores].sort((a, b) => b.aporte - a.aporte).slice(0, 3),
  };
}

export function nivelDesde({ puntaje, diasSinEntrenar, totalSesiones }) {
  if (totalSesiones < 2) return 'sin_datos';
  if (diasSinEntrenar >= 14) return 'critico';
  if (puntaje >= 80) return 'critico';
  if (puntaje >= 60) return 'alto';
  if (puntaje >= 30) return 'medio';
  return 'bajo';
}

export const INTERVENCIONES = {
  sin_datos: 'ninguna',
  bajo: 'ninguna',
  medio: 'sesion_minima',
  alto: 'pantalla_regreso',
  critico: 'vuelta_suave',
};

async function companeroActivo(usuarioId) {
  const parejas = await tidbQuery(
    `SELECT companero_id FROM parejas_responsabilidad
     WHERE usuario_id = ? AND activa = 1 LIMIT 1`,
    [usuarioId],
  );
  if (!parejas.length) return null;
  const companeroId = parejas[0].companero_id;
  const rows = await tidbQuery(
    `SELECT MAX(fecha_inicio) AS ultima FROM resumen_sesion
     WHERE usuario_id = ? AND fecha_inicio <= ?`,
    [companeroId, ahoraLocalSql()],
  );
  const ultima = rows[0]?.ultima;
  if (!ultima) return false;
  const dias = Math.floor((Date.now() - parseDate(ultima)) / 86400000);
  return dias <= 7;
}

export async function calcularRiesgo(usuarioId, { persist = true } = {}) {
  const usuarios = await tidbQuery(
    `SELECT meta_semanal, hora_planificada FROM usuarios WHERE id = ? LIMIT 1`,
    [usuarioId],
  );
  const usuario = usuarios[0] || { meta_semanal: 3, hora_planificada: '18:00' };
  const sesiones = await tidbQuery(
    `SELECT fecha_inicio, duracion_min, series_planificadas, series_completadas
     FROM resumen_sesion
     WHERE usuario_id = ? AND fecha_inicio <= ?
     ORDER BY fecha_inicio DESC`,
    [usuarioId, ahoraLocalSql()],
  );
  const social = await companeroActivo(usuarioId);
  const calculo = calcularFactores({
    sesiones,
    meta: usuario.meta_semanal,
    horaPlanificada: usuario.hora_planificada,
    companeroActivo: social,
  });
  const nivel = nivelDesde(calculo);
  const tipo = INTERVENCIONES[nivel];
  const factores = calculo.top.map((f) => ({
    indicador: f.clave,
    nombre: f.nombre,
    aporte: f.aporte,
    detalle: f.detalle,
  }));
  const fecha = ahoraLocalSql().slice(0, 10);

  if (persist) {
    const previos = await tidbQuery(
      'SELECT nivel FROM riesgo_abandono WHERE usuario_id = ? AND fecha = ? LIMIT 1',
      [usuarioId, fecha],
    );
    await tidbExecute(
      `INSERT INTO riesgo_abandono (usuario_id, fecha, puntaje, nivel, factores)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE puntaje = VALUES(puntaje), nivel = VALUES(nivel), factores = VALUES(factores)`,
      [usuarioId, fecha, calculo.puntaje, nivel, JSON.stringify(factores)],
    );
    const anterior = previos[0]?.nivel;
    if (tipo !== 'ninguna' && anterior !== nivel) {
      await tidbExecute(
        'INSERT INTO intervenciones (usuario_id, tipo, nivel) VALUES (?, ?, ?)',
        [usuarioId, tipo, nivel],
      );
    }
    if (nivel === 'critico') {
      await tidbExecute(
        'UPDATE rachas SET en_pausa = 1 WHERE usuario_id = ?',
        [usuarioId],
      );
    } else if (nivel === 'bajo') {
      await tidbExecute(
        'UPDATE rachas SET en_pausa = 0 WHERE usuario_id = ?',
        [usuarioId],
      );
    }
  }

  return {
    usuario_id: usuarioId,
    fecha,
    puntaje: calculo.puntaje,
    nivel,
    intervencion: tipo,
    dias_sin_entrenar: calculo.diasSinEntrenar === 999 ? null : calculo.diasSinEntrenar,
    suficientes_datos: calculo.totalSesiones >= 2,
    sesiones_14d: calculo.sesiones14,
    factores: calculo.top,
    todos_los_factores: calculo.factores,
  };
}

export async function ultimoRiesgo(usuarioId) {
  const rows = await tidbQuery(
    `SELECT puntaje, nivel, factores, fecha FROM riesgo_abandono
     WHERE usuario_id = ? ORDER BY fecha DESC LIMIT 1`,
    [usuarioId],
  );
  if (!rows.length) return null;
  const row = rows[0];
  return {
    ...row,
    factores:
      typeof row.factores === 'string' ? JSON.parse(row.factores || '[]') : row.factores,
  };
}

export async function planVueltaSuave(usuarioId) {
  const rutinas = await tidbQuery(
    `SELECT id, nombre FROM rutinas WHERE usuario_id = ? ORDER BY id ASC LIMIT 1`,
    [usuarioId],
  );
  if (!rutinas.length) return { ejercicios: [], duracion_estimada: 10 };
  const rutina = rutinas[0];
  const ejercicios = await tidbQuery(
    `SELECT re.ejercicio_id, e.nombre, e.grupo_muscular, re.series_objetivo,
            re.reps_objetivo, re.peso_inicial
     FROM rutina_ejercicios re
     JOIN ejercicios e ON e.id = re.ejercicio_id
     WHERE re.rutina_id = ?
     ORDER BY re.orden ASC
     LIMIT 4`,
    [rutina.id],
  );
  return {
    rutina_id: rutina.id,
    rutina_nombre: rutina.nombre,
    porcentaje: 65,
    duracion_estimada: 10,
    ejercicios: ejercicios.map((e) => ({
      ejercicio_id: e.ejercicio_id,
      nombre: e.nombre,
      grupo_muscular: e.grupo_muscular,
      series_objetivo: 2,
      reps_objetivo: e.reps_objetivo,
      peso_inicial: Number(e.peso_inicial || 0),
      peso_sugerido: Math.round(Number(e.peso_inicial || 0) * 0.65 * 2) / 2,
    })),
  };
}
