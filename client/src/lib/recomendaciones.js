export const SENSACIONES = [
  { id: 'estimulo', etiqueta: 'ESTÍMULO', color: 'var(--accent)' },
  { id: 'dolor', etiqueta: 'DOLOR', color: 'var(--warn)' },
  { id: 'tension', etiqueta: 'TENSIÓN', color: 'var(--accent-soft)' },
];

export const ZONAS_CUERPO = [
  {
    id: 'trapecio',
    nombre: 'Trapecio',
    vistas: {
      frente: ['M98 48 C91 52 83 56 74 61 C81 66 89 68 95 65 C98 59 99 53 99 48 Z'],
      espalda: ['M98 47 C89 51 79 56 71 63 C80 69 89 71 95 67 C98 60 99 53 99 47 Z'],
    },
  },
  {
    id: 'hombros',
    nombre: 'Hombros',
    vistas: {
      frente: ['M74 61 C64 62 57 69 56 79 C57 87 62 91 68 88 C71 80 73 70 77 64 Z'],
      espalda: ['M73 61 C63 63 57 70 57 80 C58 87 63 91 68 88 C71 80 73 70 76 64 Z'],
    },
  },
  {
    id: 'pecho',
    nombre: 'Pecho',
    vistas: {
      frente: ['M99 66 C90 65 80 69 74 76 C73 86 78 96 87 101 C93 103 98 99 100 94 Z'],
    },
  },
  {
    id: 'dorsal',
    nombre: 'Dorsal',
    vistas: {
      espalda: ['M99 67 C90 68 81 74 76 84 C73 97 77 112 85 125 C92 121 97 109 100 96 Z'],
    },
  },
  {
    id: 'biceps',
    nombre: 'Bíceps',
    vistas: {
      frente: ['M62 88 C56 96 55 108 58 119 C62 123 67 121 69 115 C70 105 68 95 66 88 Z'],
    },
  },
  {
    id: 'triceps',
    nombre: 'Tríceps',
    vistas: {
      espalda: ['M62 88 C56 96 55 108 58 119 C62 123 67 121 69 115 C70 105 68 95 66 88 Z'],
    },
  },
  {
    id: 'abdomen',
    nombre: 'Abdomen',
    vistas: {
      frente: ['M99 101 C93 103 87 103 84 108 C83 119 85 131 89 139 C94 143 98 142 100 138 Z'],
    },
  },
  {
    id: 'lumbar',
    nombre: 'Zona lumbar',
    vistas: {
      espalda: ['M99 116 C93 117 87 118 84 122 C84 131 87 139 91 144 C96 146 99 145 100 141 Z'],
    },
  },
  {
    id: 'gluteos',
    nombre: 'Glúteos',
    vistas: {
      espalda: ['M84 146 C78 151 77 161 82 168 C88 172 95 170 98 163 C98 156 93 149 87 146 Z'],
    },
  },
  {
    id: 'cuadriceps',
    nombre: 'Cuádriceps',
    vistas: {
      frente: ['M84 151 C79 164 79 181 83 197 C86 208 91 214 97 212 C99 196 98 178 96 156 C92 151 88 149 84 151 Z'],
    },
  },
  {
    id: 'isquiotibiales',
    nombre: 'Isquiotibiales',
    vistas: {
      espalda: ['M82 170 C78 183 79 199 83 211 C87 217 93 216 97 210 C99 195 98 179 95 170 C90 167 85 167 82 170 Z'],
    },
  },
  {
    id: 'gemelos',
    nombre: 'Gemelos',
    vistas: {
      frente: ['M84 219 C82 232 83 247 87 264 C90 269 95 268 97 262 C98 246 97 231 95 219 C90 216 86 216 84 219 Z'],
      espalda: ['M84 219 C82 233 84 249 88 266 C91 270 95 269 97 263 C98 247 97 232 95 219 C90 216 86 216 84 219 Z'],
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
