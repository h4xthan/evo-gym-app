import { mongoose } from './mongo.js';

const serieSchema = new mongoose.Schema(
  {
    tipo: { type: String, default: 'Normal' },
    reps: Number,
    peso_kg: Number,
    rpe: Number,
    completada: { type: Boolean, default: true },
  },
  { _id: false },
);

const ejercicioLogSchema = new mongoose.Schema(
  {
    ejercicio_id: Number,
    nombre: String,
    grupo_muscular: String,
    series: [serieSchema],
  },
  { _id: false },
);

const prSchema = new mongoose.Schema(
  {
    ejercicio_id: Number,
    nombre: String,
    kg: Number,
    reps: Number,
    epley: Number,
  },
  { _id: false },
);

const workoutLogSchema = new mongoose.Schema(
  {
    log_id: { type: String, required: true, unique: true, index: true },
    usuario_id: { type: Number, required: true, index: true },
    rutina_id: Number,
    rutina_nombre: String,
    inicio: Date,
    duracion_min: Number,
    modo: { type: String, enum: ['completo', 'sesion_minima'], default: 'completo' },
    ejercicios: [ejercicioLogSchema],
    notas: String,
    sincronizado_desde: { type: String, default: 'online' },
    records: [prSchema],
  },
  { timestamps: { createdAt: 'creado_en', updatedAt: 'actualizado_en' } },
);

const ejercicioPersonalizadoSchema = new mongoose.Schema(
  {
    ejercicio_id: Number,
    usuario_id: Number,
    nombre: String,
    grupo_muscular: String,
    equipo: String,
    creado_en: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

const feedSchema = new mongoose.Schema(
  {
    log_id: String,
    usuario_id: Number,
    nombre: String,
    tipo: String,
    texto: String,
    fecha: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false },
);

const mensajeSchema = new mongoose.Schema(
  {
    de_usuario_id: Number,
    para_usuario_id: Number,
    texto: String,
    leido: { type: Boolean, default: false },
    fecha: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

const eventoSchema = new mongoose.Schema(
  {
    log_id: String,
    usuario_id: Number,
    tipo: String,
    detalle: mongoose.Schema.Types.Mixed,
    fecha: { type: Date, default: Date.now },
  },
  { versionKey: false },
);

const metricaSchema = new mongoose.Schema(
  {
    usuario_id: Number,
    fecha: { type: Date, default: Date.now },
    peso_kg: Number,
    medidas: mongoose.Schema.Types.Mixed,
  },
  { versionKey: false },
);

const fallaTecnicaSchema = new mongoose.Schema(
  {
    codigo: String,
    mensaje: String,
    repeticiones: Number,
    porcentaje: Number,
    severidad: String,
  },
  { _id: false },
);

const repeticionTecnicaSchema = new mongoose.Schema(
  {
    numero: Number,
    valida: { type: Boolean, default: false },
    puntaje: Number,
    duracion: Number,
    duracion_seg: Number,
    notas: [String],
    codigos: [String],
    metricas: mongoose.Schema.Types.Mixed,
  },
  { _id: false },
);

const analisisTecnicaSchema = new mongoose.Schema(
  {
    analisis_id: { type: String, required: true, unique: true, index: true },
    usuario_id: { type: Number, required: true, index: true },
    ejercicio_id: { type: Number, required: true },
    ejercicio_nombre: String,
    grupo_muscular: String,
    equipo: String,
    patron: String,
    vista: String,
    fecha: { type: Date, default: Date.now, index: true },
    duracion_seg: Number,
    repeticiones: Number,
    repeticiones_detectadas: Number,
    repeticiones_detalle: [repeticionTecnicaSchema],
    limitado: { type: Boolean, default: false },
    visibilidad_pct: Number,
    precision_pct: Number,
    confiabilidad: String,
    fallas: [fallaTecnicaSchema],
    mensajes: [String],
    modelo_version: String,
    sincronizado_desde: { type: String, default: 'online' },
  },
  { versionKey: false },
);

export const WorkoutLog = mongoose.model('WorkoutLog', workoutLogSchema, 'workout_logs');
export const EjercicioPersonalizado = mongoose.model(
  'EjercicioPersonalizado',
  ejercicioPersonalizadoSchema,
  'ejercicios_personalizados',
);
export const FeedActividad = mongoose.model('FeedActividad', feedSchema, 'feed_actividad');
export const MensajeCompanero = mongoose.model(
  'MensajeCompanero',
  mensajeSchema,
  'mensajes_companeros',
);
export const EventoComportamiento = mongoose.model(
  'EventoComportamiento',
  eventoSchema,
  'eventos_comportamiento',
);
export const MetricaCorporal = mongoose.model(
  'MetricaCorporal',
  metricaSchema,
  'metricas_corporales',
);
export const AnalisisTecnica = mongoose.model(
  'AnalisisTecnica',
  analisisTecnicaSchema,
  'analisis_tecnica',
);

export async function ensureMongoIndexes() {
  await Promise.all([
    WorkoutLog.collection.createIndex({ log_id: 1 }, { unique: true, name: 'log_id_1' }),
    WorkoutLog.collection.createIndex({ usuario_id: 1, inicio: -1 }, { name: 'usuario_inicio' }),
    EjercicioPersonalizado.collection.createIndex(
      { usuario_id: 1, creado_en: -1 },
      { name: 'usuario_creado' },
    ),
    FeedActividad.collection.createIndex({ fecha: -1 }, { name: 'fecha_desc' }),
    MensajeCompanero.collection.createIndex(
      { para_usuario_id: 1, fecha: -1 },
      { name: 'destinatario_fecha' },
    ),
    EventoComportamiento.collection.createIndex(
      { usuario_id: 1, fecha: -1 },
      { name: 'usuario_fecha' },
    ),
    MetricaCorporal.collection.createIndex(
      { usuario_id: 1, fecha: -1 },
      { name: 'usuario_fecha' },
    ),
    AnalisisTecnica.collection.createIndex(
      { analisis_id: 1 },
      { unique: true, name: 'analisis_id_1' },
    ),
    AnalisisTecnica.collection.createIndex(
      { usuario_id: 1, fecha: -1 },
      { name: 'usuario_fecha_tecnica' },
    ),
  ]);
}
