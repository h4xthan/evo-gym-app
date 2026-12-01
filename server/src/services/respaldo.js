import { mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tidbHealth, tidbQuery } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import {
  AnalisisTecnica,
  EjercicioPersonalizado,
  EventoComportamiento,
  FeedActividad,
  MensajeCompanero,
  MetricaCorporal,
  WorkoutLog,
} from '../db/models.js';

const TABLAS = [
  'usuarios',
  'suscripciones',
  'ejercicios',
  'rutinas',
  'rutina_ejercicios',
  'parejas_responsabilidad',
  'rachas',
  'titulos',
  'hitos',
  'resumen_sesion',
  'riesgo_abandono',
  'intervenciones',
  'consentimientos',
];

const COLECCIONES = {
  workout_logs: WorkoutLog,
  ejercicios_personalizados: EjercicioPersonalizado,
  feed_actividad: FeedActividad,
  mensajes_companeros: MensajeCompanero,
  eventos_comportamiento: EventoComportamiento,
  metricas_corporales: MetricaCorporal,
  analisis_tecnica: AnalisisTecnica,
};

const DIRECTORIO = path.resolve(process.env.BACKUP_DIR || path.join(process.cwd(), 'backups'));

function sufijo(motivo) {
  return String(motivo || 'fallo')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'fallo';
}

async function conservarCuatro() {
  const archivos = (await readdir(DIRECTORIO))
    .filter((nombre) => nombre.startsWith('snapshot-') && nombre.endsWith('.json'))
    .sort();
  for (const viejo of archivos.slice(0, Math.max(0, archivos.length - 4))) {
    await unlink(path.join(DIRECTORIO, viejo)).catch(() => {});
  }
}

export async function crearSnapshotPreFallo(motivo = 'caida-controlada') {
  const generadoEn = new Date();
  const errores = [];
  const tidb = {};

  for (const tabla of TABLAS) {
    try {
      const filas = await tidbQuery(`SELECT * FROM ${tabla}`);
      tidb[tabla] =
        tabla === 'usuarios'
          ? filas.map(({ hash, ...usuario }) => usuario)
          : filas;
    } catch (err) {
      errores.push(`TiDB · ${tabla}: ${err.message}`);
    }
  }

  const mongodb = {};
  if (mongoUp()) {
    for (const [coleccion, Modelo] of Object.entries(COLECCIONES)) {
      try {
        mongodb[coleccion] = await Modelo.find({}).lean().exec();
      } catch (err) {
        errores.push(`MongoDB · ${coleccion}: ${err.message}`);
      }
    }
  } else {
    errores.push('MongoDB no estaba disponible antes de la caída controlada.');
  }

  const snapshot = {
    formato: 'evo-snapshot-v1',
    motivo,
    generado_en: generadoEn.toISOString(),
    desencadenado_por: 'caida_controlada',
    estado: {
      tidb: await tidbHealth(),
      mongodb: mongoUp(),
    },
    errores,
    tidb,
    mongodb,
  };

  await mkdir(DIRECTORIO, { recursive: true });
  const stamp = generadoEn.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const archivo = `snapshot-${stamp}-${sufijo(motivo)}.json`;
  await writeFile(path.join(DIRECTORIO, archivo), JSON.stringify(snapshot, null, 2), 'utf8');
  await conservarCuatro();

  return {
    archivo,
    directorio: DIRECTORIO,
    generado_en: snapshot.generado_en,
    completo: errores.length === 0,
    errores,
  };
}
