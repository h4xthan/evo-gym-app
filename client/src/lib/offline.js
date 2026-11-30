import { openDB } from 'idb';
import { api } from './api.js';

const DB_NAME = 'evo-offline';
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 2, {
      upgrade(database) {
        if (!database.objectStoreNames.contains('pendientes')) {
          database.createObjectStore('pendientes', { keyPath: 'log_id' });
        }
        if (!database.objectStoreNames.contains('resumenes')) {
          database.createObjectStore('resumenes', { keyPath: 'log_id' });
        }
        if (!database.objectStoreNames.contains('rutinas')) {
          database.createObjectStore('rutinas', { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains('analisis')) {
          database.createObjectStore('analisis', { keyPath: 'analisis_id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function registrarBackgroundSync() {
  if (!('serviceWorker' in navigator) || !('SyncManager' in window)) return false;
  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.sync.register('evo-sesiones-post');
    return true;
  } catch {
    return false;
  }
}

export async function guardarPendiente(sesion) {
  const database = await db();
  await database.put('pendientes', { ...sesion, estado: 'pendiente' });
  registrarBackgroundSync().catch(() => {});
}

export async function listarPendientes() {
  const database = await db();
  return database.getAll('pendientes');
}

export async function eliminarPendiente(logId) {
  const database = await db();
  await database.delete('pendientes', logId);
}

export async function guardarResumenLocal(logId, resumen) {
  const database = await db();
  await database.put('resumenes', { log_id: logId, ...resumen });
}

export async function obtenerResumenLocal(logId) {
  const database = await db();
  return database.get('resumenes', logId);
}

export async function guardarRutinasCache(rutinas) {
  const database = await db();
  const tx = database.transaction('rutinas', 'readwrite');
  await tx.store.clear();
  for (const r of rutinas) await tx.store.put(r);
  await tx.done;
}

export async function obtenerRutinasCache() {
  const database = await db();
  return database.getAll('rutinas');
}

export async function guardarAnalisisPendiente(analisis) {
  const database = await db();
  await database.put('analisis', { ...analisis, estado: 'pendiente' });
}

export async function guardarAnalisisCache(analisis) {
  const database = await db();
  await database.put('analisis', { ...analisis, estado: 'guardado' });
}

export async function listarAnalisisPendientes() {
  const database = await db();
  const todos = await database.getAll('analisis');
  return todos.filter((a) => a.estado === 'pendiente');
}

export async function listarAnalisisCache() {
  const database = await db();
  const todos = await database.getAll('analisis');
  return todos
    .filter((a) => a.estado !== 'pendiente')
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}

export async function eliminarAnalisisPendiente(analisisId) {
  const database = await db();
  await database.delete('analisis', analisisId);
}

let sincronizando = false;
const enCurso = new Set();

export function marcarEnCurso(logId) {
  enCurso.add(logId);
}

export function desmarcarEnCurso(logId) {
  enCurso.delete(logId);
}

export async function sincronizarPendientes() {
  if (sincronizando || !navigator.onLine) return 0;
  sincronizando = true;
  let sincronizadas = 0;
  try {
    const pendientes = await listarPendientes();
    for (const p of pendientes) {
      if (enCurso.has(p.log_id)) continue;
      enCurso.add(p.log_id);
      try {
        const respuesta = await api.post('/api/sesiones', {
          ...p,
          sincronizado_desde: 'offline',
        });
        await guardarResumenLocal(p.log_id, {
          ...respuesta,
          pendiente: !respuesta.log_guardado,
        });
        if (respuesta.log_guardado) await eliminarPendiente(p.log_id);
        sincronizadas += 1;
      } catch (err) {
        if (err.status && err.status >= 400 && err.status < 500) {
          await eliminarPendiente(p.log_id);
        }
      } finally {
        enCurso.delete(p.log_id);
      }
    }
  } finally {
    sincronizando = false;
  }
  if (sincronizadas > 0) {
    window.dispatchEvent(
      new CustomEvent('evo:sync', { detail: { cantidad: sincronizadas } }),
    );
  }
  return sincronizadas;
}

let sincronizandoAnalisis = false;
const analisisEnCurso = new Set();

export async function sincronizarAnalisis() {
  if (sincronizandoAnalisis || !navigator.onLine) return 0;
  sincronizandoAnalisis = true;
  let sincronizados = 0;
  try {
    const pendientes = await listarAnalisisPendientes();
    for (const a of pendientes) {
      if (analisisEnCurso.has(a.analisis_id)) continue;
      analisisEnCurso.add(a.analisis_id);
      try {
        const respuesta = await api.post('/api/tecnica', {
          ...a,
          sincronizado_desde: 'offline',
        });
        await guardarAnalisisCache({
          ...(respuesta.analisis || a),
          analisis_id: a.analisis_id,
          fecha: a.fecha,
          estado: 'guardado',
        });
        await eliminarAnalisisPendiente(a.analisis_id);
        sincronizados += 1;
      } catch (err) {
        if (err.status && err.status >= 400 && err.status < 500) {
          await eliminarAnalisisPendiente(a.analisis_id);
        }
      } finally {
        analisisEnCurso.delete(a.analisis_id);
      }
    }
  } finally {
    sincronizandoAnalisis = false;
  }
  if (sincronizados > 0) {
    window.dispatchEvent(
      new CustomEvent('evo:analisis-sync', { detail: { cantidad: sincronizados } }),
    );
  }
  return sincronizados;
}

export function iniciarSincronizacion() {
  const alConectar = () => {
    sincronizarPendientes();
    sincronizarAnalisis();
    registrarBackgroundSync().catch(() => {});
  };
  window.addEventListener('online', alConectar);
  if (navigator.onLine) alConectar();
  const interval = setInterval(() => {
    if (navigator.onLine) {
      sincronizarPendientes();
      sincronizarAnalisis();
    }
  }, 60_000);
  return () => {
    clearInterval(interval);
    window.removeEventListener('online', alConectar);
  };
}
