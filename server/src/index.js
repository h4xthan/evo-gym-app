import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { initTiDB, tidbHealth } from './db/tidb.js';
import { connectMongo, mongoUp, startMongoRetry } from './db/mongo.js';
import { ensureMongoIndexes } from './db/models.js';
import { asyncHandler, errorHandler } from './middleware/errors.js';
import { programarRiesgoDiario } from './jobs/riesgo.js';
import { ejecutarSeed } from '../scripts/seed.js';

import authRoutes, { loginHandler } from './routes/auth.js';
import perfilRoutes from './routes/perfil.js';
import ejerciciosRoutes from './routes/ejercicios.js';
import respaldoRoutes from './routes/respaldo.js';
import rutinasRoutes from './routes/rutinas.js';
import sesionesRoutes from './routes/sesiones.js';
import inicioRoutes from './routes/inicio.js';
import progresoRoutes from './routes/progreso.js';
import companeroRoutes from './routes/companero.js';
import riesgoRoutes from './routes/riesgo.js';
import tecnicaRoutes from './routes/tecnica.js';
import comprasRoutes from './routes/compras.js';
import demoRoutes from './routes/demo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(
  cors({
    origin:
      config.corsOrigin === '*'
        ? true
        : config.corsOrigin.split(',').map((o) => o.trim()),
  }),
);
app.use(express.json({ limit: '1mb' }));

app.get('/health', async (_req, res) => {
  const tidb = await tidbHealth();
  const mongodb = mongoUp();
  res.status(200).json({
    tidb,
    mongodb,
    status: tidb && mongodb ? 'ok' : 'degradado',
    ts: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.post('/login', asyncHandler(loginHandler));
app.use('/api/perfil', perfilRoutes);
app.use('/api/ejercicios', ejerciciosRoutes);
app.use('/api/rutinas', rutinasRoutes);
app.use('/api/sesiones', sesionesRoutes);
app.use('/api/respaldo', respaldoRoutes);
app.use('/api/inicio', inicioRoutes);
app.use('/api/progreso', progresoRoutes);
app.use('/api/companero', companeroRoutes);
app.use('/api/riesgo', riesgoRoutes);
app.use('/api/tecnica', tecnicaRoutes);
app.use('/api/compras', comprasRoutes);
app.use('/api/demo', demoRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada', code: 'NO_ENCONTRADA' });
});

const clientDist = path.resolve(here, '../../client/dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

async function arrancar() {
  if (config.autoSeed) {
    try {
      await ejecutarSeed({ cerrar: false, soloSiVacio: true });
    } catch (err) {
      console.error('[Seed automático] falló; la API continuará con los datos existentes:', err.message);
    }
  }
  const tidbListo = await initTiDB();
  if (!tidbListo) {
    console.warn('[TiDB] no disponible al arrancar; reintentando cada 10 s');
    const reintento = setInterval(async () => {
      if (await initTiDB()) {
        console.log('[TiDB] conexión recuperada y esquema verificado');
        clearInterval(reintento);
      }
    }, 10_000);
    reintento.unref?.();
  }
  await connectMongo();
  if (mongoUp()) {
    await ensureMongoIndexes().catch((err) =>
      console.warn('[MongoDB] no se pudieron crear los índices:', err.message),
    );
  }
  startMongoRetry();
  programarRiesgoDiario();
  app.listen(config.port, () => {
    console.log(`\n  EVO API escuchando en http://localhost:${config.port}`);
    console.log(`  Health: http://localhost:${config.port}/health\n`);
  });
}

arrancar().catch((err) => {
  console.error('No se pudo arrancar EVO:', err);
  process.exit(1);
});

export default app;
