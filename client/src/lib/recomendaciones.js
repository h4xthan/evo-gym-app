export const SENSACIONES = [
  { id: 'estimulo', etiqueta: 'ESTÍMULO', color: '#AFFA01' },
  { id: 'dolor', etiqueta: 'DOLOR', color: '#FFFFFF' },
  { id: 'tension', etiqueta: 'TENSIÓN', color: '#CFED89' },
];

export const ZONAS_CUERPO = [
  {
    id: 'trapecio',
    nombre: 'Trapecio',
    vistas: {
      frente: [[100, 55, 20, 8]],
      espalda: [[100, 57, 24, 10]],
    },
  },
  {
    id: 'hombros',
    nombre: 'Hombros',
    vistas: {
      frente: [[66, 70, 12, 10], [134, 70, 12, 10]],
      espalda: [[66, 70, 12, 10], [134, 70, 12, 10]],
    },
  },
  {
    id: 'pecho',
    nombre: 'Pecho',
    vistas: { frente: [[84, 86, 16, 13], [116, 86, 16, 13]] },
  },
  {
    id: 'dorsal',
    nombre: 'Dorsal',
    vistas: { espalda: [[82, 100, 16, 22], [118, 100, 16, 22]] },
  },
  {
    id: 'biceps',
    nombre: 'Bíceps',
    vistas: { frente: [[57, 108, 8, 17], [143, 108, 8, 17]] },
  },
  {
    id: 'triceps',
    nombre: 'Tríceps',
    vistas: { espalda: [[57, 108, 8, 17], [143, 108, 8, 17]] },
  },
  {
    id: 'abdomen',
    nombre: 'Abdomen',
    vistas: { frente: [[100, 118, 19, 20]] },
  },
  {
    id: 'lumbar',
    nombre: 'Zona lumbar',
    vistas: { espalda: [[100, 119, 19, 16]] },
  },
  {
    id: 'gluteos',
    nombre: 'Glúteos',
    vistas: { espalda: [[84, 154, 16, 13], [116, 154, 16, 13]] },
  },
  {
    id: 'cuadriceps',
    nombre: 'Cuádriceps',
    vistas: { frente: [[84, 170, 14, 25], [116, 170, 14, 25]] },
  },
  {
    id: 'isquiotibiales',
    nombre: 'Isquiotibiales',
    vistas: { espalda: [[84, 176, 14, 24], [116, 176, 14, 24]] },
  },
  {
    id: 'gemelos',
    nombre: 'Gemelos',
    vistas: {
      frente: [[84, 233, 10, 18], [116, 233, 10, 18]],
      espalda: [[84, 233, 10, 18], [116, 233, 10, 18]],
    },
  },
];

const ZONAS_OBJETIVO = {
  Pecho: ['pecho', 'hombros', 'triceps'],
  Espalda: ['dorsal', 'trapecio', 'lumbar'],
  Pierna: ['cuadriceps', 'isquiotibiales', 'gluteos', 'gemelos'],
  Hombro: ['hombros', 'trapecio'],
  Brazo: ['biceps', 'triceps'],
  Core: ['abdomen', 'lumbar'],
};

const CONSEJOS_ZONA = {
  trapecio: 'Relaja los hombros antes de cada serie y evita elevarlos hacia las orejas.',
  hombros: 'Mantén los omóplatos estables y baja la carga si el hombro se adelanta.',
  pecho: 'Abre el pecho sin arquear la zona lumbar y controla la fase de bajada.',
  dorsal: 'Inicia el movimiento desde el codo y piensa en juntar las escápulas.',
  biceps: 'Evita balancear el tronco; deja el codo quieto y sube con control.',
  triceps: 'Mantén el codo cerca del cuerpo y no bloquees la articulación al final.',
  abdomen: 'Exhala al contraer y evita que la zona lumbar se separe del suelo.',
  lumbar: 'Neutraliza la columna, baja la carga y acorta el rango si notas tirón.',
  gluteos: 'Empuja desde los glúteos y no dejes que las rodillas se cierren.',
  cuadriceps: 'Reparte el peso en todo el pie y sube sin extender la rodilla de golpe.',
  isquiotibiales: 'Cadera atrás, espalda larga y bajada pausada.',
  gemelos: 'Sube de puntillas con calma y haz una pausa breve arriba.',
};

export function nombreZona(id) {
  return ZONAS_CUERPO.find((z) => z.id === id)?.nombre || id;
}

export function generarRecomendaciones({ grupo = '', ficha = null, selecciones = {} } = {}) {
  const entries = Object.entries(selecciones).filter(([, valores]) =>
    Object.values(valores || {}).some((n) => Number(n) > 0),
  );

  if (!entries.length) {
    return [
      {
        titulo: 'MARCA CÓMO TE SIENTES',
        texto:
          'Elige una sensación, toca una zona del cuerpo y ajusta la intensidad. Con eso prepararemos una guía breve para este ejercicio.',
      },
    ];
  }

  const objetivo = ZONAS_OBJETIVO[grupo] || [];
  const resultado = [];
  const agregar = (titulo, texto) => {
    if (!resultado.some((r) => r.titulo === titulo && r.texto === texto)) {
      resultado.push({ titulo, texto });
    }
  };

  for (const [zonaId, valores] of entries) {
    const nombre = nombreZona(zonaId);
    const dolor = Number(valores.dolor || 0);
    const estimulo = Number(valores.estimulo || 0);
    const tension = Number(valores.tension || 0);

    if (dolor >= 7) {
      agregar(
        'PAUSA Y CUIDA ESTA ZONA',
        `Si sientes dolor intenso en ${nombre.toLowerCase()}, detén la serie. Un dolor que no cede merece valoración profesional.`,
      );
    } else if (dolor > 0) {
      agregar(
        `DOLOR EN ${nombre.toUpperCase()}`,
        `Baja la carga un 10–20 %, reduce el rango y comprueba que el movimiento no force esa zona. ${CONSEJOS_ZONA[zonaId] || ''}`,
      );
    }

    if (estimulo > 0 && objetivo.includes(zonaId) && estimulo <= 3) {
      agregar(
        `BUSCA MÁS ESTÍMULO EN ${nombre.toUpperCase()}`,
        `Esta zona suele participar en ${grupo.toLowerCase() || 'este ejercicio'}. Haz la bajada más lenta y mantén dos segundos de pausa en la posición fuerte.`,
      );
    } else if (estimulo >= 6) {
      agregar(
        `BUEN ESTÍMULO EN ${nombre.toUpperCase()}`,
        'Es una señal útil. Mantén la carga actual sólo si puedes repetir el movimiento con control.',
      );
    } else if (estimulo > 0 && !objetivo.includes(zonaId)) {
      agregar(
        'REPARTE EL TRABAJO',
        `Notas bastante actividad en ${nombre.toLowerCase()}. Revisa la postura para que el esfuerzo no se desvíe del objetivo del ejercicio.`,
      );
    }

    if (tension > 0) {
      agregar(
        `TENSIÓN EN ${nombre.toUpperCase()}`,
        `${CONSEJOS_ZONA[zonaId] || 'Suelta la tensión sin perder la postura.'} Exhala durante el esfuerzo y baja el ritmo.`,
      );
    }
  }

  if (ficha?.puntos?.length) {
    agregar('CLAVE DEL EJERCICIO', ficha.puntos[0]);
  }

  agregar(
    'REGLA SUAVE',
    'Un ajuste pequeño es suficiente: cambia carga, ritmo o rango, pero no los tres a la vez.',
  );

  return resultado.slice(0, 6);
}
