export const NIVELES = [
  { clave: 'principiante', nombre: 'Principiante' },
  { clave: 'intermedio', nombre: 'Intermedio' },
  { clave: 'avanzado', nombre: 'Avanzado' },
];

export const PLANES = {
  principiante: {
    clave: 'principiante',
    nombre: 'Principiante',
    etiqueta: 'PLAN PRINCIPIANTE',
    resumen: 'Empieza con lo básico y crea el hábito.',
    dias_semana: 2,
    duracion_min: '45–60 min',
    ejercicios_rango: '5–6',
    series_rango: '12–15',
    rasgos: [
      '2 días por semana',
      'Enfoque en técnica',
      'Máquinas y peso libre',
      'Progresión suave',
    ],
  },
  intermedio: {
    clave: 'intermedio',
    nombre: 'Intermedio',
    etiqueta: 'PLAN INTERMEDIO',
    resumen: 'Sube cargas de forma segura y constante.',
    dias_semana: 3,
    duracion_min: '60–75 min',
    ejercicios_rango: '6–8',
    series_rango: '15–20',
    rasgos: [
      '+2.5 kg cada 2 semanas',
      'RPE objetivo 7–8',
      '−1 serie en semana de descarga',
      'Torso · Pierna · Full body',
      '2–6 meses entrenando',
    ],
  },
  avanzado: {
    clave: 'avanzado',
    nombre: 'Avanzado',
    etiqueta: 'PLAN AVANZADO',
    resumen: 'Más volumen, más detalle, misma constancia.',
    dias_semana: 4,
    duracion_min: '75–90 min',
    ejercicios_rango: '8–10',
    series_rango: '20–25',
    rasgos: [
      '+2.5–5 kg cada 2 semanas',
      'RPE objetivo 8–9',
      '−2 series en semana de descarga',
      'Torso · Pierna · Empuje · Tirón',
      'Más de 6 meses entrenando',
    ],
  },
};

export function planDe(clave) {
  const k = String(clave || '').toLowerCase();
  return PLANES[k] || PLANES.principiante;
}

export function nivelIdx(clave) {
  const i = NIVELES.findIndex((n) => n.clave === String(clave || '').toLowerCase());
  return i < 0 ? 0 : i;
}

export const OBJETIVOS = [
  { clave: 'Ganar fuerza', plan: 'intermedio', icono: 'fuerza' },
  { clave: 'Sentirme más saludable', plan: 'principiante', icono: 'salud' },
  { clave: 'Crear constancia', plan: 'principiante', icono: 'constancia' },
];

export const DIAS_NOMBRE = {
  L: 'Lunes',
  M: 'Martes',
  X: 'Miércoles',
  J: 'Jueves',
  V: 'Viernes',
  S: 'Sábado',
  D: 'Domingo',
};
