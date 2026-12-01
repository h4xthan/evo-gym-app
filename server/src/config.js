import 'dotenv/config';

const produccion = process.env.NODE_ENV === 'production';

function exigir(nombre, valor, esValido, detalle) {
  if (!produccion) return valor;
  if (!esValido(valor)) {
    throw new Error(`Configuración inválida en producción: ${nombre} ${detalle}`);
  }
  return valor;
}

const jwtSecret = exigir(
  'JWT_SECRET',
  process.env.JWT_SECRET || 'evo-demo-secret',
  (valor) => valor && valor !== 'evo-demo-secret',
  'debe ser un secreto propio',
);

const corsOrigin = exigir(
  'CORS_ORIGIN',
  process.env.CORS_ORIGIN || '*',
  (valor) => valor && valor !== '*',
  'debe ser el origen exacto del cliente',
);

const tidbHost = exigir(
  'TIDB_HOST',
  process.env.TIDB_HOST || '127.0.0.1',
  (valor) => valor && !['localhost', '127.0.0.1'].includes(valor),
  'debe apuntar a TiDB Cloud',
);

const tidbSsl = exigir(
  'TIDB_SSL',
  String(process.env.TIDB_SSL || 'false'),
  (valor) => valor === 'true',
  'debe ser true con TLS',
);

const mongoUri = exigir(
  'MONGO_URI',
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/evo',
  (valor) => valor && !valor.includes('127.0.0.1') && !valor.includes('localhost'),
  'debe apuntar a MongoDB Atlas',
);

export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret,
  corsOrigin,
  cronRiesgo: process.env.CRON_RIESGO || '0 6 * * *',
  demoFallos: String(process.env.EVO_DEMO_FALLOS || 'false') === 'true',
  autoSeed: String(process.env.EVO_AUTO_SEED || 'false') === 'true',
  tidb: {
    host: tidbHost,
    port: Number(process.env.TIDB_PORT || 3306),
    user: exigir(
      'TIDB_USER',
      process.env.TIDB_USER || 'evo',
      (valor) => valor && valor !== 'evo',
      'debe ser el usuario de tu cuenta',
    ),
    password: exigir(
      'TIDB_PASSWORD',
      process.env.TIDB_PASSWORD || 'evo',
      (valor) => valor && valor !== 'evo',
      'debe ser la contraseña de tu cuenta',
    ),
    database: process.env.TIDB_DB || 'evo',
    ssl: String(tidbSsl) === 'true',
  },
  mongoUri,
};
