import mysql from 'mysql2/promise';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let pool = null;
let lastError = null;

export function withTimeout(promise, ms, label = 'operacion') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Tiempo de espera agotado en ${label} (${ms} ms)`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function poolOptions() {
  const { host, port, user, password, database, ssl } = config.tidb;
  return {
    host,
    port,
    user,
    password,
    database,
    waitForConnections: true,
    connectionLimit: 8,
    queueLimit: 0,
    connectTimeout: 4000,
    multipleStatements: true,
    dateStrings: true,
    ...(ssl ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
  };
}

export async function ensureDatabase() {
  const { host, port, user, password, database, ssl } = config.tidb;
  const conn = await withTimeout(
    mysql.createConnection({
      host,
      port,
      user,
      password,
      connectTimeout: 4000,
      ...(ssl ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } } : {}),
    }),
    5000,
    'conexion TiDB',
  );
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${database.replace(/`/g, '')}\``,
    );
  } finally {
    await conn.end().catch(() => {});
  }
}

export async function initTiDB({ schema = true } = {}) {
  try {
    try {
      await ensureDatabase();
    } catch (dbErr) {
      console.warn('[TiDB] no se pudo crear la base (puede existir ya):', dbErr.message);
    }
    if (!pool) {
      pool = mysql.createPool(poolOptions());
    }
    if (schema) {
      const sql = await fs.readFile(path.join(here, 'schema.sql'), 'utf8');
      const statements = sql
        .replace(/^\s*--.*$/gm, '')
        .split(/;\s*\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const statement of statements) {
        await pool.query(statement);
      }
      if (config.tidb.ssl) {
        try {
          await pool.query('ALTER TABLE resumen_sesion SET TIFLASH REPLICA 1');
          console.log('[TiDB] réplica TiFlash solicitada para resumen_sesion');
        } catch (err) {
          console.warn('[TiDB] TiFlash no disponible (opcional):', err.message);
        }
      }
    }
    lastError = null;
    console.log('[TiDB] conexión establecida');
    return true;
  } catch (err) {
    lastError = err;
    console.error('[TiDB] no disponible:', err.message);
    return false;
  }
}

export function getPool() {
  if (!pool) {
    pool = mysql.createPool(poolOptions());
  }
  return pool;
}

export async function tidbQuery(sql, params = []) {
  const p = getPool();
  const [rows] = await withTimeout(p.query(sql, params), 5000, 'consulta TiDB');
  return rows;
}

export async function tidbExecute(sql, params = []) {
  const p = getPool();
  const [result] = await withTimeout(p.execute(sql, params), 5000, 'consulta TiDB');
  return result;
}

export async function tidbHealth() {
  try {
    await tidbQuery('SELECT 1 AS ok');
    return true;
  } catch (err) {
    lastError = err;
    return false;
  }
}

export function tidbLastError() {
  return lastError;
}

export async function closeTiDB() {
  if (pool) {
    await pool.end().catch(() => {});
    pool = null;
  }
}
