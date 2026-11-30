import cron from 'node-cron';
import { tidbQuery } from '../db/tidb.js';
import { calcularRiesgo } from '../services/abandono.js';
import { config } from '../config.js';

export async function recalcularTodos() {
  try {
    const usuarios = await tidbQuery('SELECT id FROM usuarios');
    for (const u of usuarios) {
      try {
        await calcularRiesgo(u.id);
      } catch (err) {
        console.warn(`[Riesgo] usuario ${u.id}:`, err.message);
      }
    }
    console.log(`[Riesgo] cálculo diario completado (${usuarios.length} usuarios)`);
  } catch (err) {
    console.error('[Riesgo] no se pudo ejecutar el job:', err.message);
  }
}

export function programarRiesgoDiario() {
  const tarea = cron.schedule(config.cronRiesgo, recalcularTodos, {
    timezone: 'America/Mazatlan',
  });
  return tarea;
}
