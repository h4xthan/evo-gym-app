import { Router } from 'express';
import { tidbQuery, tidbExecute } from '../db/tidb.js';
import { mongoUp } from '../db/mongo.js';
import { EjercicioPersonalizado } from '../db/models.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, httpError } from '../middleware/errors.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q, grupo, equipo, id, catalogo } = req.query;
    const where = [];
    const params = [];
    if (id) {
      where.push('id = ?');
      params.push(Number(id) || 0);
    }
    if (catalogo === '1' || catalogo === 'true') {
      where.push("categoria <> 'personalizado'");
    }
    if (q) {
      where.push('nombre LIKE ?');
      params.push(`%${q}%`);
    }
    if (grupo && grupo !== 'Todo') {
      where.push('grupo_muscular = ?');
      params.push(grupo);
    }
    if (equipo && equipo !== 'Todo') {
      where.push('equipo = ?');
      params.push(equipo);
    }
    const ejercicios = await tidbQuery(
      `SELECT id, nombre, grupo_muscular, equipo, categoria FROM ejercicios
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY grupo_muscular, nombre`,
      params,
    );
    res.json({ ejercicios, degradado: !mongoUp() });
  }),
);

router.post(
  '/personalizados',
  asyncHandler(async (req, res) => {
    const { nombre, grupo_muscular, equipo } = req.body || {};
    if (!nombre || !String(nombre).trim()) {
      throw httpError(400, 'Ponle un nombre a tu ejercicio.', 'NOMBRE_REQUERIDO');
    }
    if (!grupo_muscular) {
      throw httpError(400, 'Elige un grupo muscular.', 'GRUPO_REQUERIDO');
    }
    const result = await tidbExecute(
      `INSERT INTO ejercicios (nombre, grupo_muscular, equipo, categoria, creado_por)
       VALUES (?, ?, ?, 'personalizado', ?)`,
      [
        String(nombre).trim(),
        grupo_muscular,
        equipo || 'Peso corporal',
        req.usuario.id,
      ],
    );
    const ejercicio = {
      id: result.insertId,
      nombre: String(nombre).trim(),
      grupo_muscular,
      equipo: equipo || 'Peso corporal',
      categoria: 'personalizado',
    };
    let guardadoMongo = false;
    if (mongoUp()) {
      await EjercicioPersonalizado.create({
        ejercicio_id: result.insertId,
        usuario_id: req.usuario.id,
        nombre: ejercicio.nombre,
        grupo_muscular: ejercicio.grupo_muscular,
        equipo: ejercicio.equipo,
      })
        .then(() => {
          guardadoMongo = true;
        })
        .catch(() => {});
    }
    res.status(201).json({
      ejercicio,
      degradado: !mongoUp(),
      guardado_mongo: guardadoMongo,
    });
  }),
);

export default router;
