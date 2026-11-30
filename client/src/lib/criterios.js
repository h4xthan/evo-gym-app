export const CRITERIOS = {
  press: { familia: 'codo', invertir: false, rom: 70, romMin: 35, duracion: [350, 7000], tecnica: 'press' },
  apertura: { familia: 'hombro', invertir: false, rom: 60, romMin: 30, duracion: [350, 6000], tecnica: 'abduccion', limitado: true },
  dip: { familia: 'codo', invertir: false, rom: 70, romMin: 40, duracion: [350, 7000], tecnica: 'press' },
  traccion_vertical: { familia: 'codo', invertir: true, rom: 80, romMin: 40, duracion: [400, 7000], tecnica: 'traccion' },
  remo: { familia: 'codo', invertir: true, rom: 70, romMin: 35, duracion: [400, 7000], tecnica: 'remo' },
  sentadilla: { familia: 'rodilla', invertir: true, rom: 60, romMin: 35, duracion: [500, 8000], tecnica: 'sentadilla' },
  prensa: { familia: 'rodilla', invertir: true, rom: 55, romMin: 30, duracion: [400, 7000], tecnica: 'sentadilla', limitado: true },
  zancada: { familia: 'rodilla', invertir: true, rom: 60, romMin: 35, duracion: [500, 8000], tecnica: 'sentadilla' },
  bisagra: { familia: 'cadera', invertir: true, rom: 55, romMin: 30, duracion: [500, 8000], tecnica: 'bisagra' },
  hip_thrust: { familia: 'cadera', invertir: false, rom: 50, romMin: 28, duracion: [400, 7000], tecnica: 'bisagra' },
  curl_rodilla: { familia: 'rodilla', invertir: true, rom: 65, romMin: 35, duracion: [400, 7000], tecnica: 'rodilla', limitado: true },
  extension_rodilla: { familia: 'rodilla', invertir: false, rom: 65, romMin: 35, duracion: [400, 7000], tecnica: 'rodilla', limitado: true },
  gemelo: { familia: 'tobillo', invertir: true, rom: 25, romMin: 12, duracion: [350, 5000], tecnica: 'tobillo', limitado: true },
  curl_bicep: { familia: 'codo', invertir: true, rom: 80, romMin: 40, duracion: [400, 7000], tecnica: 'curl' },
  extension_codo: { familia: 'codo', invertir: false, rom: 65, romMin: 35, duracion: [400, 7000], tecnica: 'curl' },
  abduccion: { familia: 'hombro', invertir: false, rom: 60, romMin: 35, duracion: [400, 6000], tecnica: 'abduccion' },
  pullover: { familia: 'hombro', invertir: false, rom: 55, romMin: 30, duracion: [400, 7000], tecnica: 'abduccion', limitado: true },
  core: { familia: 'linea', invertir: false, rom: 0, romMin: 0, duracion: [0, 0], tecnica: 'linea' },
  core_movil: { familia: 'cadera', invertir: true, rom: 45, romMin: 25, duracion: [400, 7000], tecnica: 'bisagra', limitado: true },
};

function limitar(valor, min = 0, max = 1) {
  return Math.max(min, Math.min(max, valor));
}

function promedio(valores) {
  return valores.length ? valores.reduce((total, valor) => total + valor, 0) / valores.length : 0;
}

function deriva(muestras, clave) {
  const puntos = muestras.map((m) => m[clave]).filter(Boolean);
  if (puntos.length < 2) return 0;
  const xs = puntos.map((p) => p.x);
  const ys = puntos.map((p) => p.y);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

function continuidad(valores) {
  const maximo = Math.max(...valores);
  const indicePico = valores.indexOf(maximo);
  const antes = Math.max(1, indicePico);
  const despues = Math.max(1, valores.length - indicePico - 1);
  let subidas = 0;
  let bajadas = 0;
  for (let i = 1; i <= indicePico; i += 1) {
    if (valores[i] >= valores[i - 1] - 4) subidas += 1;
  }
  for (let i = indicePico + 1; i < valores.length; i += 1) {
    if (valores[i] <= valores[i - 1] + 4) bajadas += 1;
  }
  const subida = indicePico ? subidas / antes : 0;
  const bajada = indicePico < valores.length - 1 ? bajadas / despues : 0;
  return { valor: (subida + bajada) / 2, indicePico };
}

function picosUnicos(valores, indicePico) {
  const maximo = Math.max(...valores);
  const umbral = Math.min(...valores) + (maximo - Math.min(...valores)) * 0.7;
  let picos = 0;
  for (let i = 1; i < valores.length - 1; i += 1) {
    if (valores[i] >= umbral && valores[i] >= valores[i - 1] && valores[i] > valores[i + 1]) picos += 1;
  }
  if (!picos && indicePico > 0 && indicePico < valores.length - 1) picos = 1;
  if (picos === 1) return { valor: 1, picos };
  if (picos === 2) return { valor: 0.6, picos };
  return { valor: 0.25, picos };
}

function tecnicaCodo(muestras, escala, tipo, codigos) {
  const codoDeriva = deriva(muestras, 'codo') / escala;
  const hombroDeriva = deriva(muestras, 'hombro') / escala;
  let valor = limitar(1 - (codoDeriva - 0.15) / 0.5) * limitar(1 - (hombroDeriva - 0.1) / 0.5);
  if (tipo === 'curl' && codoDeriva > 0.22) codigos.push('CODO_SEPARADO');
  if (hombroDeriva > 0.28) codigos.push('IMPULSO_CORPORAL');
  const angulos = muestras.map((m) => m.anguloCodo).filter(Number.isFinite);
  if (tipo === 'press' && angulos.some((a) => a > 178)) codigos.push('BLOQUEO_SECO');
  if (tipo === 'curl' && angulos.length && Math.max(...angulos) < 140) codigos.push('RANGO_INCOMPLETO');
  return limitar(valor);
}

function tecnicaRodilla(muestras, escala, tipo, codigos) {
  const caderas = muestras.map((m) => m.cadera).filter(Boolean);
  const tobillos = muestras.map((m) => m.tobillo).filter(Boolean);
  const rodillas = muestras.map((m) => m.rodilla).filter(Boolean);
  const escalaPierna = promedio(caderas.map((cadera, i) => Math.abs(cadera.y - (tobillos[i]?.y ?? cadera.y)))) || escala;
  const alineacion = promedio(
    rodillas.map((rodilla, i) => Math.abs(rodilla.x - (tobillos[i]?.x ?? rodilla.x))),
  ) / escalaPierna;
  const caderaDeriva = deriva(muestras, 'cadera') / escala;
  let valor = limitar(1 - (alineacion - 0.12) / 0.45) * limitar(1 - (caderaDeriva - 0.2) / 1);
  if (alineacion > 0.4) codigos.push('RODILLA_ADENTRO');
  if (caderaDeriva > 0.65) codigos.push('TRONCO_MOVIL');
  if (tipo === 'sentadilla') {
    const profundidad = muestras.some((m) => m.cadera && m.rodilla && m.cadera.y >= m.rodilla.y - escala * 0.25);
    if (!profundidad) codigos.push('PROFUNDIDAD_INSUFICIENTE');
  }
  return limitar(valor);
}

function tecnicaCadera(muestras, escala, codigos) {
  const rodillaDeriva = deriva(muestras, 'rodilla') / escala;
  const hombroDeriva = deriva(muestras, 'hombro') / escala;
  const valor = limitar(1 - (rodillaDeriva - 0.15) / 0.8) * limitar(1 - (hombroDeriva - 0.2) / 1);
  if (rodillaDeriva > 0.5) codigos.push('ARCO_LUMBAR');
  if (hombroDeriva > 0.65) codigos.push('IMPULSO_CORPORAL');
  return valor;
}

function tecnicaHombro(muestras, escala, codigos) {
  const valores = muestras.map((m) => m.senal);
  const pico = muestras[valores.indexOf(Math.max(...valores))];
  if (!pico?.hombro || !pico?.muñeca) return 1;
  const altura = (pico.hombro.y - pico.muñeca.y) / escala;
  const lateral = Math.abs(pico.muñeca.x - pico.hombro.x) / escala;
  const codo = pico.anguloCodo ?? 180;
  const valor =
    limitar(1 - Math.abs(altura - 0.35) / 0.9) *
    limitar((lateral - 0.15) / 0.5) *
    limitar((codo - 100) / 50);
  if (altura > 1.05) codigos.push('RECORRIDO_FUERA_DE_LINEA');
  if (lateral < 0.3) codigos.push('RECORRIDO_FUERA_DE_LINEA');
  if (codo < 125) codigos.push('BRAZO_FLEXIONADO');
  if (deriva(muestras, 'cadera') / escala > 0.35) codigos.push('TRONCO_MOVIL');
  return valor;
}

function tecnicaTobillo(muestras, escala, codigos) {
  const escalaPierna = escala * 1.6;
  const tobillos = muestras.map((m) => m.tobillo).filter(Boolean);
  const pies = muestras.map((m) => m.pie).filter(Boolean);
  const elevaciones = tobillos.map((tobillo, i) => ((pies[i]?.y ?? tobillo.y) - tobillo.y) / escalaPierna);
  const valor = limitar((promedio(elevaciones) + 0.02) / 0.25);
  if (promedio(elevaciones) < 0.04) codigos.push('TALON_NO_SUBE');
  if (deriva(muestras, 'rodilla') / escala > 0.25) codigos.push('RODILLA_ADENTRO');
  return valor;
}

function tecnicaLinea(muestras, codigos) {
  const angulos = muestras.map((m) => m.angulo).filter(Number.isFinite);
  const desviacion = promedio(angulos.map((a) => Math.abs(180 - a)));
  if (desviacion > 25) codigos.push('LINEA_CORPORAL');
  return limitar(1 - (desviacion - 6) / 30);
}

function puntuarTecnica(criterio, muestras, escala, codigos) {
  if (criterio.familia === 'codo') return tecnicaCodo(muestras, escala, criterio.tecnica, codigos);
  if (criterio.familia === 'rodilla') return tecnicaRodilla(muestras, escala, criterio.tecnica, codigos);
  if (criterio.familia === 'cadera') return tecnicaCadera(muestras, escala, codigos);
  if (criterio.familia === 'hombro') return tecnicaHombro(muestras, escala, codigos);
  if (criterio.familia === 'tobillo') return tecnicaTobillo(muestras, escala, codigos);
  return tecnicaLinea(muestras, codigos);
}

function estabilidadPorFamilia(criterio, muestras, escala) {
  const claves = {
    codo: ['hombro'],
    rodilla: ['cadera', 'tobillo'],
    cadera: ['rodilla'],
    hombro: ['cadera'],
    tobillo: ['rodilla'],
    linea: ['cadera'],
  }[criterio.familia] || ['cadera'];
  const derivas = claves.map((clave) => deriva(muestras, clave) / escala);
  const divisor = criterio.familia === 'codo' || criterio.familia === 'hombro' ? 0.5 : 1;
  return limitar(1 - (Math.max(...derivas, 0) - 0.12) / divisor);
}

export function puntuarRepeticion(criterio, muestras, duracion, rangoObservado) {
  const codigos = [];
  if (!muestras.length) {
    return { puntaje: 0, amplitud: 0, continuidad: 0, tecnica: 0, codigos: ['MOVIMIENTO_NO_RECONOCIDO'] };
  }
  const valores = muestras.map((m) => m.senal);
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const recorrido = maximo - minimo;
  const amplitud = limitar(recorrido / Math.max(rangoObservado, criterio.romMin * 1.4));
  if (recorrido < criterio.romMin * 0.8) codigos.push('RANGO_INCOMPLETO');

  const continua = continuidad(valores);
  if (continua.valor < 0.62) codigos.push('MOVIMIENTO_IRREGULAR');

  const picos = picosUnicos(valores, continua.indicePico);
  if (picos.valor < 0.6) codigos.push('DOBLE_PICO');

  const escala = promedio(muestras.map((m) => m.escala)) || 0.3;
  const estabilidad = estabilidadPorFamilia(criterio, muestras, escala);
  if (estabilidad < 0.55) codigos.push('TRONCO_MOVIL');

  const tecnica = puntuarTecnica(criterio, muestras, escala, codigos);

  const [minDuracion, maxDuracion] = criterio.duracion;
  const ritmo =
    duracion >= minDuracion && duracion <= maxDuracion
      ? 1
      : duracion >= minDuracion * 0.6 && duracion <= maxDuracion * 1.4
        ? 0.5
        : 0;
  if (ritmo < 1) codigos.push(duracion < minDuracion ? 'CONTROL' : 'RITMO_IRREGULAR');

  const puntaje = Math.round(
    25 * amplitud +
      20 * continua.valor +
      10 * picos.valor +
      20 * estabilidad +
      20 * tecnica +
      5 * ritmo,
  );
  return {
    puntaje,
    amplitud,
    continuidad: continua.valor,
    estabilidad,
    tecnica,
    ritmo,
    codigos: [...new Set(codigos)],
  };
}

export function crearResumenLinea(muestras) {
  const angulos = muestras.map((m) => m.angulo).filter(Number.isFinite);
  const desviaciones = angulos.map((a) => Math.abs(180 - a));
  const malas = desviaciones.filter((d) => d > 25).length;
  const porcentaje = desviaciones.length ? Math.round((1 - malas / desviaciones.length) * 100) : 0;
  return {
    repeticiones: 0,
    repeticiones_detectadas: 0,
    precision_pct: porcentaje,
    visibilidad_pct: 0,
    confiabilidad: porcentaje >= 70 ? 'alta' : porcentaje >= 45 ? 'media' : 'baja',
    fallas: porcentaje < 70 ? [{ codigo: 'LINEA_CORPORAL', repeticiones: 1, porcentaje: 100 - porcentaje, severidad: 'media' }] : [],
    mensajes: porcentaje < 70 ? ['Mantén una línea recta de hombros a tobillos.'] : ['Buen trabajo: mantuviste la línea estable.'],
  };
}
