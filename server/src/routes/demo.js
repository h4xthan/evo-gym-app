import { Router } from 'express';
import { mongoUp } from '../db/mongo.js';
import { tidbHealth, tidbQuery } from '../db/tidb.js';
import { firmarToken, requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';
import { calcularRiesgo } from '../services/abandono.js';
import { calcularRacha } from '../services/racha.js';
import { esPremium } from '../services/suscripciones.js';
import { crearSnapshotPreFallo } from '../services/respaldo.js';
import {
  cambiarFalla,
  estadoFallas,
  fallasHabilitadas,
  recuperarTodas,
} from '../services/fallas.js';

const router = Router();

export const PERFILES_DEMO = [
  {
    clave: 'constante',
    nombre: 'Alex Rivera',
    email: 'alex@evo.app',
    descripcion: 'Racha activa · se espera riesgo bajo (0)',
    esperado: 'bajo',
  },
  {
    clave: 'medio',
    nombre: 'Marta Ritmo',
    email: 'marta@evo.app',
    descripcion: 'Bajó un poco el ritmo · se espera riesgo medio (~45)',
    esperado: 'medio',
  },
  {
    clave: 'enfriandose',
    nombre: 'Luis Enfriándose',
    email: 'luis@evo.app',
    descripcion: 'Bajó la frecuencia · se espera riesgo alto (~64)',
    esperado: 'alto',
  },
  {
    clave: 'ausente',
    nombre: 'Sofía Ausente',
    email: 'sofia@evo.app',
    descripcion: '14+ días sin entrenar · se espera crítico',
    esperado: 'critico',
  },
];

router.get(
  '/perfiles',
  asyncHandler(async (_req, res) => {
  const correos = PERFILES_DEMO.map((p) => p.email);
  const marcadores = correos.map(() => '?').join(', ');
  const rows = await tidbQuery(
    `SELECT id, email, nombre FROM usuarios WHERE email IN (${marcadores})`,
    correos,
  );

    const disponibles = PERFILES_DEMO.map((p) => ({
      ...p,
      disponible: rows.some((r) => r.email === p.email),
      usuario_id: rows.find((r) => r.email === p.email)?.id || null,
    }));
    res.json({ perfiles: disponibles });
  }),
);

router.post(
  '/perfil',
  asyncHandler(async (req, res) => {
    const { perfil } = req.body || {};
    const definicion = PERFILES_DEMO.find((p) => p.clave === perfil);
    if (!definicion) {
      throw httpError(400, 'Perfil de demo desconocido.', 'PERFIL_INVALIDO');
    }
    const rows = await tidbQuery('SELECT * FROM usuarios WHERE email = ? LIMIT 1', [
      definicion.email,
    ]);
    if (!rows.length) {
      throw httpError(
        404,
        'Los perfiles de demo no existen. Ejecuta `npm run seed` primero.',
        'SIN_DEMO',
      );
    }
    const usuario = rows[0];
    delete usuario.hash;
    usuario.premium = await esPremium(usuario.id);
    const riesgo = await calcularRiesgo(usuario.id);
    const racha = await calcularRacha(usuario.id);
    res.json({
      token: firmarToken(usuario),
      usuario,
      riesgo,
      racha,
      perfil: definicion.clave,
    });
  }),
);

const soloCuentasDemo = asyncHandler(async (req, _res, next) => {
  if (!fallasHabilitadas()) {
    throw httpError(404, 'Panel de caídas deshabilitado.', 'DEMO_FALLOS_NO_DISPONIBLE');
  }
  const correo = req.usuario?.email;
  if (!PERFILES_DEMO.some((p) => p.email === correo)) {
    throw httpError(403, 'Esta acción sólo está disponible en cuentas demo.', 'DEMO_SOLO_CUENTAS');
  }
  next();
});

router.get(
  '/fallas/estado',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(estadoFallas());
  }),
);

router.post(
  '/fallas',
  requireAuth,
  soloCuentasDemo,
  asyncHandler(async (req, res) => {
    const { base, accion } = req.body || {};
    let resultado;
    let respaldo = null;
    if (accion === 'caer' && ['tidb', 'mongodb'].includes(base)) {
      try {
        respaldo = await crearSnapshotPreFallo(`${base}-caer`);
      } catch (err) {
        respaldo = { archivo: null, completo: false, errores: [err.message] };
      }
    }
    if (base === 'todas' && accion === 'recuperar') {
      resultado = await recuperarTodas();
    } else {
      try {
        resultado = await cambiarFalla(base, accion);
      } catch (err) {
        throw httpError(400, 'Base o acción no válida.', 'FALLA_INVALIDA');
      }
    }
    res.json({
      ok: true,
      ...resultado,
      respaldo,
      estado: estadoFallas(),
      health: {
        tidb: await tidbHealth(),
        mongodb: mongoUp(),
      },
    });
  }),
);

export default router;
