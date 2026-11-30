import { tidbQuery, tidbExecute } from '../db/tidb.js';

export const PLANTILLAS = [
  {
    nombre: 'Torso A',
    descripcion: 'Pecho, espalda y brazos',
    ejercicios: [
      ['Press inclinado', 3, 8, 60],
      ['Jalón al pecho', 3, 10, 50],
      ['Press banca', 3, 8, 70],
      ['Remo con barra', 3, 10, 55],
      ['Elevaciones laterales', 3, 12, 10],
      ['Curl bíceps', 3, 12, 12],
    ],
  },
  {
    nombre: 'Pierna B',
    descripcion: 'Fuerza y volumen de pierna',
    ejercicios: [
      ['Sentadilla', 4, 8, 80],
      ['Prensa', 3, 10, 140],
      ['Peso muerto rumano', 3, 10, 70],
      ['Curl femoral', 3, 12, 40],
      ['Extensión de cuádriceps', 3, 12, 45],
      ['Elevación de gemelos', 2, 15, 60],
    ],
  },
];

export async function obtenerRutinas(usuarioId) {
  const rutinas = await tidbQuery(
    `SELECT id, nombre, descripcion FROM rutinas
     WHERE usuario_id = ? ORDER BY id ASC`,
    [usuarioId],
  );
  if (!rutinas.length) return [];
  const ids = rutinas.map((r) => r.id);
  const filas = await tidbQuery(
    `SELECT re.rutina_id, re.ejercicio_id, re.series_objetivo, re.reps_objetivo,
            re.peso_inicial, re.orden, e.nombre, e.grupo_muscular, e.equipo
     FROM rutina_ejercicios re
     JOIN ejercicios e ON e.id = re.ejercicio_id
     WHERE re.rutina_id IN (${ids.map(() => '?').join(',')})
     ORDER BY re.rutina_id, re.orden`,
    ids,
  );
  return rutinas.map((r) => {
    const ejercicios = filas
      .filter((f) => f.rutina_id === r.id)
      .map((f) => ({
        ejercicio_id: f.ejercicio_id,
        nombre: f.nombre,
        grupo_muscular: f.grupo_muscular,
        equipo: f.equipo,
        series_objetivo: f.series_objetivo,
        reps_objetivo: f.reps_objetivo,
        peso_inicial: Number(f.peso_inicial || 0),
        orden: f.orden,
      }));
    return {
      ...r,
      predeterminada: PLANTILLAS.some((p) => p.nombre === r.nombre),
      ejercicios,
      total_ejercicios: ejercicios.length,
      total_series: ejercicios.reduce((a, e) => a + Number(e.series_objetivo), 0),
    };
  });
}

export async function crearRutinasBase(usuarioId) {
  for (const plantilla of PLANTILLAS) {
    const result = await tidbExecute(
      'INSERT INTO rutinas (usuario_id, nombre, descripcion) VALUES (?, ?, ?)',
      [usuarioId, plantilla.nombre, plantilla.descripcion],
    );
    let orden = 0;
    for (const [nombre, series, reps, peso] of plantilla.ejercicios) {
      const rows = await tidbQuery(
        'SELECT id FROM ejercicios WHERE nombre = ? LIMIT 1',
        [nombre],
      );
      if (!rows.length) continue;
      await tidbExecute(
        `INSERT INTO rutina_ejercicios
          (rutina_id, ejercicio_id, series_objetivo, reps_objetivo, peso_inicial, orden)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [result.insertId, rows[0].id, series, reps, peso, orden],
      );
      orden += 1;
    }
  }
}

export async function crearRutina(usuarioId, { nombre, descripcion = '', ejercicios = [] }) {
  const result = await tidbExecute(
    'INSERT INTO rutinas (usuario_id, nombre, descripcion) VALUES (?, ?, ?)',
    [usuarioId, nombre, descripcion],
  );
  let orden = 0;
  for (const e of ejercicios) {
    await tidbExecute(
      `INSERT INTO rutina_ejercicios
        (rutina_id, ejercicio_id, series_objetivo, reps_objetivo, peso_inicial, orden)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        result.insertId,
        e.ejercicio_id,
        e.series_objetivo || 3,
        e.reps_objetivo || 10,
        e.peso_inicial || 0,
        orden,
      ],
    );
    orden += 1;
  }
  return result.insertId;
}
