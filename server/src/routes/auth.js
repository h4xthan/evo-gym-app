import { Router } from 'express';
import bcrypt from 'bcrypt';
import { tidbQuery, tidbExecute } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { firmarToken } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';
import { crearRutinasBase } from '../services/rutinas.js';
import { esPremium } from '../services/suscripciones.js';

const router = Router();

function usuarioPublico(u) {
  return {
    id: u.id,
    email: u.email,
    nombre: u.nombre,
    objetivo: u.objetivo,
    nivel: u.nivel,
    meta_semanal: u.meta_semanal,
    dias_entreno: u.dias_entreno,
    hora_planificada: u.hora_planificada,
    identidad: u.identidad,
    nivel_asignado: u.nivel_asignado,
    franja_horaria: u.franja_horaria,
    minutos_disponibles: u.minutos_disponibles,
    recordatorio: Boolean(u.recordatorio),
    onboarding_paso: u.onboarding_paso ?? 0,
    onboarding_completo: Boolean(u.onboarding_completo),
    creado_en: u.creado_en,
  };
}

async function sembrarUsuario(usuarioId, { rutinas = true } = {}) {
  await tidbExecute(
    `INSERT IGNORE INTO rachas (usuario_id, semanas_cumplidas, racha_actual, racha_maxima)
     VALUES (?, 0, 0, 0)`,
    [usuarioId],
  );
  await tidbExecute(
    `INSERT IGNORE INTO consentimientos (usuario_id, avisar_companero, notificaciones)
     VALUES (?, 1, 1)`,
    [usuarioId],
  );
  if (rutinas) {
    const existentes = await tidbQuery(
      'SELECT id FROM rutinas WHERE usuario_id = ? LIMIT 1',
      [usuarioId],
    );
    if (!existentes.length) await crearRutinasBase(usuarioId);
  }
}

router.post(
  '/registro',
  asyncHandler(async (req, res) => {
    const { email, password, nombre, objetivo, nivel, meta_semanal } = req.body || {};
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw httpError(400, 'Escribe un correo válido.', 'EMAIL_INVALIDO');
    }
    if (!password || String(password).length < 8) {
      throw httpError(
        400,
        'La contraseña debe tener al menos 8 caracteres.',
        'PASSWORD_CORTA',
      );
    }
    if (!nombre || !String(nombre).trim()) {
      throw httpError(400, 'Cuéntanos tu nombre.', 'NOMBRE_REQUERIDO');
    }
    const existentes = await tidbQuery('SELECT id FROM usuarios WHERE email = ?', [
      email.toLowerCase(),
    ]);
    if (existentes.length) {
      throw httpError(409, 'Ese correo ya tiene una cuenta en EVO.', 'EMAIL_EXISTE');
    }
    const hash = await bcrypt.hash(password, 10);
    const result = await tidbExecute(
      `INSERT INTO usuarios (email, hash, nombre, objetivo, nivel, meta_semanal)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        email.toLowerCase(),
        hash,
        String(nombre).trim(),
        objetivo || 'Crear constancia',
        nivel || 'Principiante',
        Math.max(1, Math.min(7, Number(meta_semanal) || 3)),
      ],
    );
    await sembrarUsuario(result.insertId);
    const rows = await tidbQuery('SELECT * FROM usuarios WHERE id = ?', [
      result.insertId,
    ]);
    const usuario = { ...usuarioPublico(rows[0]), premium: await esPremium(result.insertId) };
    res.status(201).json({
      token: firmarToken(usuario),
      usuario,
      degradado: !mongoUp(),
    });
  }),
);

export const loginHandler = async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    throw httpError(400, 'Escribe tu correo y contraseña.', 'DATOS_REQUERIDOS');
  }
  const rows = await tidbQuery('SELECT * FROM usuarios WHERE email = ? LIMIT 1', [
    String(email).toLowerCase(),
  ]);
  if (!rows.length) {
    throw httpError(401, 'Correo o contraseña incorrectos.', 'CREDENCIALES');
  }
  const ok = await bcrypt.compare(password, rows[0].hash);
  if (!ok) {
    throw httpError(401, 'Correo o contraseña incorrectos.', 'CREDENCIALES');
  }
  const usuario = { ...usuarioPublico(rows[0]), premium: await esPremium(rows[0].id) };
  res.json({ token: firmarToken(usuario), usuario, degradado: !mongoUp() });
};

router.post('/login', asyncHandler(loginHandler));

export default router;
