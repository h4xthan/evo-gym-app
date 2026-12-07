import bcrypt from 'bcrypt';
import { v4 as uuid } from 'uuid';
import { pathToFileURL } from 'node:url';
import { initTiDB, tidbQuery, tidbExecute, closeTiDB } from '../src/db/tidb.js';
import { connectMongo, mongoose, mongoUp } from '../src/db/mongo.js';
import {
  WorkoutLog,
  EjercicioPersonalizado,
  FeedActividad,
  MensajeCompanero,
  MetricaCorporal,
  EventoComportamiento,
  AnalisisTecnica,
  ensureMongoIndexes,
} from '../src/db/models.js';
import { crearRutinasBase, obtenerRutinas } from '../src/services/rutinas.js';
import { mondayOf, addDays, calcularRacha, TITULOS } from '../src/services/racha.js';
import { calcularRiesgo } from '../src/services/abandono.js';
import { sqlDate } from '../src/services/sesiones.js';

const EJERCICIOS = [
  ['Press militar', 'Hombro', 'Barra'],
  ['Elevaciones laterales', 'Hombro', 'Mancuernas'],
  ['Curl bíceps', 'Brazo', 'Mancuernas'],
  ['Curl martillo', 'Brazo', 'Mancuernas'],
  ['Extensión de tríceps', 'Brazo', 'Mancuerna'],
  ['Tríceps polea', 'Brazo', 'Polea'],
  ['Sentadilla', 'Pierna', 'Barra'],
  ['Zancadas', 'Pierna', 'Mancuernas'],
  ['Peso muerto rumano', 'Pierna', 'Barra'],
  ['Elevación de gemelos', 'Pierna', 'Máquina'],
];

const PLANES = [
  {
    clave: 'principiante',
    nombre: 'Principiante',
    dias_semana: 2,
    duracion_min: '45–60 min',
    ejercicios_rango: '5–6',
    series_rango: '12–15',
    rasgos: [
      '2 días por semana',
      'Ejercicios básicos y máquinas',
      'Enfoque en técnica',
      'Primer mes de adaptación',
    ],
  },
  {
    clave: 'intermedio',
    nombre: 'Intermedio',
    dias_semana: 3,
    duracion_min: '60–75 min',
    ejercicios_rango: '6–8',
    series_rango: '15–20',
    rasgos: [
      '3 días por semana',
      'Torso · Pierna · Full body',
      'Progresión de cargas',
      '2–6 meses entrenando',
    ],
  },
  {
    clave: 'avanzado',
    nombre: 'Avanzado',
    dias_semana: 4,
    duracion_min: '75–90 min',
    ejercicios_rango: '8–10',
    series_rango: '20–25',
    rasgos: [
      '4 días por semana',
      'Torso · Pierna · Empuje · Tirón',
      'Periodización y RPE',
      'Más de 6 meses entrenando',
    ],
  },
];

const USUARIOS = [
  {
    email: 'alex@evo.app',
    nombre: 'Alex Rivera',
    objetivo: 'Ganar fuerza',
    nivel: 'Intermedio',
    meta_semanal: 3,
    dias_entreno: 'L,M,X',
    hora_planificada: '18:00',
    identidad: 'Una persona constante',
  },
  {
    email: 'ana@evo.app',
    nombre: 'Ana Martínez',
    objetivo: 'Sentirme más saludable',
    nivel: 'Intermedio',
    meta_semanal: 3,
    dias_entreno: 'L,M,V',
    hora_planificada: '19:00',
    identidad: 'Fuerza en progreso',
  },
  {
    email: 'luis@evo.app',
    nombre: 'Luis Enfriándose',
    objetivo: 'Crear constancia',
    nivel: 'Principiante',
    meta_semanal: 3,
    dias_entreno: 'L,M,X',
    hora_planificada: '18:00',
    identidad: 'Una persona constante',
  },
  {
    email: 'sofia@evo.app',
    nombre: 'Sofía Ausente',
    objetivo: 'Sentirme más saludable',
    nivel: 'Principiante',
    meta_semanal: 3,
    dias_entreno: 'M,J,S',
    hora_planificada: '18:00',
    identidad: 'Una persona constante',
  },
  {
    email: 'marta@evo.app',
    nombre: 'Marta Ritmo',
    objetivo: 'Crear constancia',
    nivel: 'Principiante',
    meta_semanal: 3,
    dias_entreno: 'M,J,V',
    hora_planificada: '18:00',
    identidad: 'Una persona constante',
  },
];

async function limpiar() {
  const tablas = [
    'resumen_sesion',
    'intervenciones',
    'riesgo_abandono',
    'hitos',
    'rachas',
    'parejas_responsabilidad',
    'rutina_ejercicios',
    'rutinas',
    'ejercicios',
    'suscripciones',
    'consentimientos',
    'usuarios',
    'titulos',
  ];
  for (const t of tablas) {
    await tidbExecute(`DELETE FROM ${t}`);
  }
  await tidbQuery('ALTER TABLE usuarios AUTO_INCREMENT = 1');
  await tidbQuery('ALTER TABLE ejercicios AUTO_INCREMENT = 1');
  if (mongoUp()) {
    await Promise.all([
      WorkoutLog.deleteMany({}),
      EjercicioPersonalizado.deleteMany({}),
      FeedActividad.deleteMany({}),
      MensajeCompanero.deleteMany({}),
      MetricaCorporal.deleteMany({}),
      EventoComportamiento.deleteMany({}),
      AnalisisTecnica.deleteMany({}),
    ]);
  }
}

function fechaConHora(base, hora, minuto = 0) {
  const d = new Date(base);
  d.setHours(hora, minuto, 0, 0);
  return d;
}

async function crearSesion({
  usuario,
  rutina,
  fecha,
  weekIndex,
  ratio = 1,
  duracion = 55,
  multiplicador = 1,
  feed = true,
}) {
  const logId = uuid();
  let planificadas = 0;
  let completadas = 0;
  let volumen = 0;
  const ejerciciosLog = [];
  for (const ex of rutina.ejercicios) {
    const base = Number(ex.peso_inicial || 20);
    const peso = Math.round((base + (5 - Math.min(weekIndex, 5)) * 3) * multiplicador);
    const series = [];
    const totalCompletas = Math.round(ex.series_objetivo * ratio);
    for (let i = 0; i < ex.series_objetivo; i += 1) {
      const completada = i < totalCompletas;
      const reps = Number(ex.reps_objetivo) + (i === 0 ? 1 : 0);
      series.push({
        tipo: i === ex.series_objetivo - 1 && i > 1 ? 'Dropset' : 'Normal',
        reps,
        peso_kg: peso,
        rpe: completada ? 8 : undefined,
        completada,
      });
      planificadas += 1;
      if (completada) {
        completadas += 1;
        volumen += peso * reps;
      }
    }
    ejerciciosLog.push({
      ejercicio_id: ex.ejercicio_id,
      nombre: ex.nombre,
      grupo_muscular: ex.grupo_muscular,
      series,
    });
  }
  await tidbExecute(
    `INSERT INTO resumen_sesion
      (usuario_id, log_id, rutina_id, rutina_nombre, fecha_inicio, duracion_min,
       series_planificadas, series_completadas, volumen_total, prs, modo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'completo')`,
    [
      usuario.id,
      logId,
      rutina.id,
      rutina.nombre,
      sqlDate(fecha),
      duracion,
      planificadas,
      completadas,
      Math.round(volumen * 100) / 100,
    ],
  );
  if (mongoUp()) {
    await WorkoutLog.create({
      log_id: logId,
      usuario_id: usuario.id,
      rutina_id: rutina.id,
      rutina_nombre: rutina.nombre,
      inicio: fecha,
      duracion_min: duracion,
      modo: 'completo',
      ejercicios: ejerciciosLog,
      notas: '',
      sincronizado_desde: 'seed',
    });
    if (feed) {
      await FeedActividad.create({
        usuario_id: usuario.id,
        nombre: usuario.nombre.split(' ')[0],
        tipo: 'entrenamiento',
        texto: `${usuario.nombre.split(' ')[0]} completó ${rutina.nombre} · ${Math.round(volumen)} kg de volumen`,
        fecha,
      });
    }
  }
}

export async function ejecutarSeed({ cerrar = true, soloSiVacio = false } = {}) {
  console.log('Iniciando seed de EVO…');
  const tidbOk = await initTiDB({ schema: true });
  if (!tidbOk) {
    throw new Error('No se pudo conectar a TiDB/MySQL. Revisa tu .env o docker-compose.');
  }
  await connectMongo();
  if (!mongoUp()) {
    console.warn('MongoDB no disponible: el seed continuará solo con TiDB.');
  } else {
    await ensureMongoIndexes();
  }
  if (soloSiVacio) {
    const filas = await tidbQuery('SELECT COUNT(*) AS total FROM usuarios');
    if (Number(filas[0]?.total) > 0) {
      console.log('[Seed] ya existen datos; se omite el seed automático sin borrar nada.');
      if (cerrar) {
        await closeTiDB();
        await mongoose.disconnect().catch(() => {});
      }
      return false;
    }
  }
  await limpiar();

  for (const [nombre, grupo, equipo] of EJERCICIOS) {
    await tidbExecute(
      `INSERT INTO ejercicios (nombre, grupo_muscular, equipo, categoria)
       VALUES (?, ?, ?, 'catalogo')`,
      [nombre, grupo, equipo],
    );
  }
  for (const t of TITULOS) {
    await tidbExecute(
      'INSERT INTO titulos (nombre, semanas_requeridas) VALUES (?, ?)',
      [t.nombre, t.semanas],
    );
  }
  for (const p of PLANES) {
    await tidbExecute(
      `INSERT INTO planes
        (clave, nombre, dias_semana, duracion_min, ejercicios_rango, series_rango, rasgos)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), dias_semana = VALUES(dias_semana),
         duracion_min = VALUES(duracion_min), ejercicios_rango = VALUES(ejercicios_rango),
         series_rango = VALUES(series_rango), rasgos = VALUES(rasgos)`,
      [
        p.clave,
        p.nombre,
        p.dias_semana,
        p.duracion_min,
        p.ejercicios_rango,
        p.series_rango,
        JSON.stringify(p.rasgos),
      ],
    );
  }

  const hash = await bcrypt.hash('Demo1234!', 10);
  const usuarios = {};
  for (const u of USUARIOS) {
    const result = await tidbExecute(
      `INSERT INTO usuarios
        (email, hash, nombre, objetivo, nivel, meta_semanal, dias_entreno, hora_planificada,
         identidad, nivel_asignado, franja_horaria, minutos_disponibles, recordatorio,
         onboarding_paso, onboarding_completo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 60, 1, 3, 1)`,
      [
        u.email,
        hash,
        u.nombre,
        u.objetivo,
        u.nivel,
        u.meta_semanal,
        u.dias_entreno,
        u.hora_planificada,
        u.identidad,
        u.nivel.toLowerCase(),
        Number(String(u.hora_planificada).slice(0, 2)) < 12 ? 'manana' : 'tarde',
      ],
    );
    usuarios[u.email] = { id: result.insertId, ...u };
    await tidbExecute(
      'INSERT INTO rachas (usuario_id) VALUES (?)',
      [result.insertId],
    );
    await tidbExecute(
      'INSERT INTO consentimientos (usuario_id, avisar_companero, notificaciones) VALUES (?, 1, 1)',
      [result.insertId],
    );
    await crearRutinasBase(result.insertId);
  }

  const alex = usuarios['alex@evo.app'];
  const ana = usuarios['ana@evo.app'];
  const luis = usuarios['luis@evo.app'];
  const sofia = usuarios['sofia@evo.app'];
  const marta = usuarios['marta@evo.app'];

  await tidbExecute(
    `INSERT INTO suscripciones (usuario_id, plan, monto, estado)
     VALUES (?, 'premium', 149.00, 'activa')`,
    [alex.id],
  );

  await tidbExecute(
    `INSERT INTO parejas_responsabilidad (usuario_id, companero_id, activa)
     VALUES (?, ?, 1), (?, ?, 1)`,
    [alex.id, ana.id, ana.id, alex.id],
  );

  const rutinasAlex = await obtenerRutinas(alex.id);
  const torso = rutinasAlex[0];
  const pierna = rutinasAlex[1];

  const lunes = mondayOf();
  const ahora = new Date();

  // ── Alex: 6 semanas de historial, 4 semanas completas de racha ──────────
  const semanasPasadas = [
    { w: 1, sesiones: [0, 2, 4], ratio: 1 },
    { w: 2, sesiones: [0, 2, 5], ratio: 0.95 },
    { w: 3, sesiones: [0, 2, 4], ratio: 0.9 },
    { w: 4, sesiones: [0, 2, 4], ratio: 0.95 },
    { w: 5, sesiones: [1], ratio: 0.8 },
  ];
  let indice = 0;
  for (const semana of semanasPasadas) {
    const inicioSemana = addDays(lunes, -7 * semana.w);
    for (const dia of semana.sesiones) {
      const rutina = indice % 2 === 0 ? torso : pierna;
      await crearSesion({
        usuario: alex,
        rutina,
        fecha: fechaConHora(addDays(inicioSemana, dia), 18, 5),
        weekIndex: semana.w,
        ratio: semana.ratio,
        duracion: 55 + (indice % 3) * 4,
      });
      indice += 1;
    }
  }

  // Dos sesiones de la semana actual (2 de 3, gracia disponible)
  const candidatos = [];
  for (let d = 0; d < 7; d += 1) {
    const f = fechaConHora(addDays(lunes, d), 18, 10);
    if (f <= ahora) candidatos.push(f);
  }
  let actuales = candidatos.slice(-2);
  while (actuales.length < 2) {
    actuales.unshift(new Date(ahora.getTime() - (actuales.length + 1) * 3600000));
  }
  let idxActual = 0;
  for (const fecha of actuales) {
    await crearSesion({
      usuario: alex,
      rutina: idxActual % 2 === 0 ? torso : pierna,
      fecha,
      weekIndex: 0,
      ratio: 1,
      duracion: 52 + idxActual * 6,
    });
    idxActual += 1;
  }

  // ── Ana: entrenó hoy y ya cumplió 3 de 3 ────────────────────────────────
  const fechasAna = [
    new Date(ahora.getTime() - 5 * 60000),
    fechaConHora(addDays(lunes, 0), 19, 0),
    fechaConHora(addDays(lunes, 0), 7, 0),
  ].filter((f) => f <= ahora);
  let idxAna = 0;
  for (const f of fechasAna) {
    await crearSesion({
      usuario: ana,
      rutina: idxAna % 2 === 0 ? torso : pierna,
      fecha: f,
      weekIndex: 0,
      ratio: 1,
      duracion: 50 + idxAna * 3,
      multiplicador: 0.8,
    });
    idxAna += 1;
  }
  for (let w = 1; w <= 3; w += 1) {
    for (const d of [0, 2, 4]) {
      await crearSesion({
        usuario: ana,
        rutina: d === 2 ? pierna : torso,
        fecha: fechaConHora(addDays(lunes, -7 * w + d), 19, 0),
        weekIndex: w,
        ratio: 0.95,
        duracion: 48,
        multiplicador: 0.8,
      });
    }
  }

  // ── Luis: enfriándose (riesgo alto ~64) ─────────────────────────────────
  const fechasLuis = [];
  for (const dias of [8, 11, 13]) {
    fechasLuis.push(fechaConHora(addDays(ahora, -dias), 20, 30));
  }
  for (const dias of [16, 19, 22, 26, 30, 34, 38]) {
    fechasLuis.push(fechaConHora(addDays(ahora, -dias), 18, 0));
  }
  let idxLuis = 0;
  for (const f of fechasLuis) {
    const reciente = f > addDays(ahora, -14);
    await crearSesion({
      usuario: luis,
      rutina: idxLuis % 2 === 0 ? torso : pierna,
      fecha: f,
      weekIndex: reciente ? 1 : 4,
      ratio: reciente ? 0.7 : 0.9,
      duracion: reciente ? 36 : 60,
      multiplicador: 0.7,
    });
    idxLuis += 1;
  }

  // ── Sofía: ausente 20 días (riesgo crítico) ─────────────────────────────
  const fechasSofia = [];
  for (const dias of [20, 24, 27, 31, 35, 38, 41]) {
    fechasSofia.push(fechaConHora(addDays(ahora, -dias), 18, 0));
  }
  let idxSofia = 0;
  for (const f of fechasSofia) {
    await crearSesion({
      usuario: sofia,
      rutina: idxSofia % 2 === 0 ? torso : pierna,
      fecha: f,
      weekIndex: 4,
      ratio: 0.6,
      duracion: 40,
      multiplicador: 0.65,
    });
    idxSofia += 1;
  }

  // ── Marta: riesgo medio por bajar frecuencia y duración ─────────────────
  const rutinasMarta = await obtenerRutinas(marta.id);
  const fechasMarta = [
    ...[6, 9, 12].map((d) => fechaConHora(addDays(ahora, -d), 18, 0)),
    ...[18, 21, 24, 28, 32].map((d) => fechaConHora(addDays(ahora, -d), 18, 0)),
  ];
  let idxMarta = 0;
  for (const f of fechasMarta) {
    const reciente = f > addDays(ahora, -14);
    await crearSesion({
      usuario: marta,
      rutina: idxMarta % 2 === 0 ? rutinasMarta[0] : rutinasMarta[1],
      fecha: f,
      weekIndex: reciente ? 2 : 4,
      ratio: reciente ? 0.7 : 0.9,
      duracion: reciente ? 40 : 55,
      multiplicador: 0.75,
      feed: false,
    });
    idxMarta += 1;
  }

  // ── Métricas corporales, mensajes y feed ────────────────────────────────
  if (mongoUp()) {
    for (let i = 6; i >= 0; i -= 1) {
      await MetricaCorporal.create({
        usuario_id: alex.id,
        fecha: addDays(ahora, -7 * i),
        peso_kg: Math.round((84.2 - (6 - i) * 0.3) * 10) / 10,
        medidas: { cintura_cm: 84 - (6 - i) * 0.2 },
      });
    }
    await MensajeCompanero.create([
      {
        de_usuario_id: ana.id,
        para_usuario_id: alex.id,
        texto: '¡Buen entrenamiento!',
        fecha: addDays(ahora, -1),
      },
      {
        de_usuario_id: alex.id,
        para_usuario_id: ana.id,
        texto: '¡Bien hecho!',
        fecha: new Date(ahora.getTime() - 5 * 3600000),
      },
    ]);
    await FeedActividad.create([
      {
        usuario_id: ana.id,
        nombre: 'Ana',
        tipo: 'entrenamiento',
        texto: 'Ana completó Torso B · entrenó hoy',
        fecha: new Date(ahora.getTime() - 2 * 3600000),
      },
      {
        usuario_id: alex.id,
        nombre: 'Alex',
        tipo: 'racha',
        texto: 'Alex alcanzó 4 semanas de constancia',
        fecha: addDays(ahora, -1),
      },
    ]);
    await EventoComportamiento.create([
      {
        usuario_id: luis.id,
        tipo: 'ausencia',
        detalle: { motivo: 'carga de trabajo' },
        fecha: addDays(ahora, -9),
      },
      {
        usuario_id: sofia.id,
        tipo: 'ausencia',
        detalle: { motivo: 'viaje' },
        fecha: addDays(ahora, -15),
      },
    ]);
  }

  for (const u of Object.values(usuarios)) {
    await calcularRacha(u.id);
  }
  for (const u of [alex, ana, luis, sofia, marta]) {
    const riesgo = await calcularRiesgo(u.id);
    console.log(
      `  ${u.nombre}: racha ${(await calcularRacha(u.id)).racha_actual} · riesgo ${riesgo.puntaje} (${riesgo.nivel})`,
    );
  }

  console.log('\nSeed completado. Usuarios demo:');
  console.log('  alex@evo.app  / Demo1234!  (Constante)');
  console.log('  marta@evo.app / Demo1234!  (Riesgo medio)');
  console.log('  luis@evo.app  / Demo1234!  (Enfriándose)');
  console.log('  sofia@evo.app / Demo1234!  (Ausente)');
  console.log('  ana@evo.app   / Demo1234!  (Compañera)\n');

  if (cerrar) {
    await closeTiDB();
    await mongoose.disconnect().catch(() => {});
  }
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  ejecutarSeed().catch(async (err) => {
    console.error('Seed falló:', err);
    await closeTiDB().catch(() => {});
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}
