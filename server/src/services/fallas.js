import { config } from '../config.js';
import { closeTiDB, initTiDB, tidbHealth } from '../db/tidb.js';
import { connectMongo, mongoUp, mongoose } from '../db/mongo.js';
import { ensureMongoIndexes } from '../db/models.js';

const original = {
  tidb: { ...config.tidb },
  mongoUri: config.mongoUri,
};

const estado = {
  tidb: false,
  mongodb: false,
};

const MONGO_URI_CAIDA =
  'mongodb://127.0.0.1:1/evo?serverSelectionTimeoutMS=800&connectTimeoutMS=800';

export function fallasHabilitadas() {
  return config.demoFallos === true;
}

export function estadoFallas() {
  return {
    habilitado: fallasHabilitadas(),
    tidb: estado.tidb,
    mongodb: estado.mongodb,
  };
}

export async function caerTiDB() {
  await closeTiDB();
  config.tidb = { ...config.tidb, host: '127.0.0.1', port: 1, ssl: false };
  await initTiDB({ schema: false });
  estado.tidb = true;
  return {
    base: 'tidb',
    activo: true,
    conectado: await tidbHealth(),
  };
}

export async function recuperarTiDB() {
  config.tidb = { ...original.tidb };
  await closeTiDB();
  const conectado = await initTiDB({ schema: false });
  estado.tidb = false;
  return {
    base: 'tidb',
    activo: false,
    conectado,
    salud: await tidbHealth(),
  };
}

export async function caerMongoDB() {
  await mongoose.disconnect().catch(() => {});
  config.mongoUri = MONGO_URI_CAIDA;
  estado.mongodb = true;
  const conectado = await connectMongo();
  return {
    base: 'mongodb',
    activo: true,
    conectado,
    salud: mongoUp(),
  };
}

export async function recuperarMongoDB() {
  config.mongoUri = original.mongoUri;
  estado.mongodb = false;
  await mongoose.disconnect().catch(() => {});
  const conectado = await connectMongo();
  if (conectado) await ensureMongoIndexes();
  return {
    base: 'mongodb',
    activo: false,
    conectado,
    salud: mongoUp(),
  };
}

export async function recuperarTodas() {
  const tidb = await recuperarTiDB();
  const mongodb = await recuperarMongoDB();
  return { tidb, mongodb, estado: estadoFallas() };
}

export async function cambiarFalla(base, accion) {
  if (!['tidb', 'mongodb'].includes(base)) {
    throw new Error('BASE_INVALIDA');
  }
  if (!['caer', 'recuperar'].includes(accion)) {
    throw new Error('ACCION_INVALIDA');
  }
  if (base === 'tidb') {
    return accion === 'caer' ? caerTiDB() : recuperarTiDB();
  }
  return accion === 'caer' ? caerMongoDB() : recuperarMongoDB();
}
