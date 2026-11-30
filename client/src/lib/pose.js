import { CRITERIOS, crearResumenLinea, puntuarRepeticion } from './criterios.js';
import { mensajePara } from './tecnica.js';

const INDICES = {
  izquierda: {
    hombro: 11, codo: 13, muñeca: 15, cadera: 23, rodilla: 25, tobillo: 27, pie: 31,
  },
  derecha: {
    hombro: 12, codo: 14, muñeca: 16, cadera: 24, rodilla: 26, tobillo: 28, pie: 32,
  },
};

function punto(landmarks, indice) {
  const puntoLandmark = landmarks?.[indice];
  if (!puntoLandmark) return null;
  return {
    x: puntoLandmark.x,
    y: puntoLandmark.y,
    z: puntoLandmark.z || 0,
    v: puntoLandmark.visibility ?? puntoLandmark.score ?? 0,
  };
}

function visibilidad(landmarks, indices) {
  const valores = indices.map((indice) => punto(landmarks, indice)?.v || 0);
  return valores.length ? valores.reduce((total, valor) => total + valor, 0) / valores.length : 0;
}

function angulo(a, b, c) {
  if (!a || !b || !c) return 180;
  const rad = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  return Math.abs((rad * 180) / Math.PI);
}

function medio(a, b) {
  if (!a || !b) return null;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: ((a.z || 0) + (b.z || 0)) / 2, v: (a.v + b.v) / 2 };
}

function distancia(a, b) {
  if (!a || !b) return 0;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function limitar(valor, min = 0, max = 100) {
  return Math.max(min, Math.min(max, valor));
}

function seleccionarLado(landmarks, preferido) {
  const izquierda = visibilidad(landmarks, [11, 13, 15, 23, 25, 27]);
  const derecha = visibilidad(landmarks, [12, 14, 16, 24, 26, 28]);
  if (preferido === 'izquierda' && izquierda > 0.2) return 'izquierda';
  if (preferido === 'derecha' && derecha > 0.2) return 'derecha';
  return izquierda >= derecha ? 'izquierda' : 'derecha';
}

function visibilidadLado(landmarks, lado) {
  const indices = Object.values(INDICES[lado]);
  return visibilidad(landmarks, indices);
}

function puntos(ficha, landmarks, ladoFijo) {
  if (!landmarks?.length) return null;
  const tipo = ficha.tipo || 'codo';
  const lado = tipo === 'linea' ? 'ambos' : seleccionarLado(landmarks, ladoFijo);

  if (tipo === 'linea') {
    const hombro = medio(punto(landmarks, 11), punto(landmarks, 12));
    const cadera = medio(punto(landmarks, 23), punto(landmarks, 24));
    const tobillo = medio(punto(landmarks, 27), punto(landmarks, 28));
    const vis = visibilidad(landmarks, [11, 12, 23, 24, 27, 28]);
    if (vis < 0.5) return null;
    return {
      lado,
      angulo: angulo(hombro, cadera, tobillo),
      hombro,
      cadera,
      tobillo,
      visibilidad: vis,
      escala: distancia(hombro, cadera) || 0.25,
    };
  }

  const indices = INDICES[lado];
  const vis = visibilidadLado(landmarks, lado);
  if (vis < 0.45) return null;

  if (tipo === 'codo') {
    const hombro = punto(landmarks, indices.hombro);
    const codo = punto(landmarks, indices.codo);
    const muñeca = punto(landmarks, indices.muñeca);
    const cadera = punto(landmarks, indices.cadera);
    const anguloCodo = angulo(hombro, codo, muñeca);
    return {
      lado,
      angulo: anguloCodo,
      anguloCodo,
      hombro,
      codo,
      muñeca,
      cadera,
      visibilidad: vis,
      escala: distancia(hombro, cadera) || 0.25,
    };
  }

  if (tipo === 'rodilla') {
    const cadera = punto(landmarks, indices.cadera);
    const rodilla = punto(landmarks, indices.rodilla);
    const tobillo = punto(landmarks, indices.tobillo);
    const hombro = punto(landmarks, indices.hombro);
    const otro = lado === 'izquierda' ? INDICES.derecha : INDICES.izquierda;
    return {
      lado,
      angulo: angulo(cadera, rodilla, tobillo),
      anguloOpuesto: angulo(punto(landmarks, otro.cadera), punto(landmarks, otro.rodilla), punto(landmarks, otro.tobillo)),
      cadera,
      rodilla,
      tobillo,
      hombro,
      visibilidad: vis,
      escala: distancia(cadera, tobillo) || 0.35,
    };
  }

  if (tipo === 'cadera') {
    const hombro = punto(landmarks, indices.hombro);
    const cadera = punto(landmarks, indices.cadera);
    const rodilla = punto(landmarks, indices.rodilla);
    return {
      lado,
      angulo: angulo(hombro, cadera, rodilla),
      hombro,
      cadera,
      rodilla,
      visibilidad: vis,
      escala: distancia(hombro, cadera) || 0.3,
    };
  }

  if (tipo === 'hombro') {
    const cadera = punto(landmarks, indices.cadera);
    const hombro = punto(landmarks, indices.hombro);
    const codo = punto(landmarks, indices.codo);
    const muñeca = punto(landmarks, indices.muñeca);
    return {
      lado,
      angulo: angulo(cadera, hombro, muñeca),
      anguloCodo: angulo(hombro, codo, muñeca),
      hombro,
      codo,
      muñeca,
      cadera,
      visibilidad: vis,
      escala: distancia(hombro, cadera) || 0.25,
    };
  }

  if (tipo === 'tobillo') {
    const rodilla = punto(landmarks, indices.rodilla);
    const tobillo = punto(landmarks, indices.tobillo);
    const pie = punto(landmarks, indices.pie);
    return {
      lado,
      angulo: angulo(rodilla, tobillo, pie),
      rodilla,
      tobillo,
      pie,
      visibilidad: vis,
      escala: distancia(rodilla, tobillo) || 0.3,
    };
  }

  return null;
}

export function crearAnalizador(ficha) {
  const criterio = CRITERIOS[ficha?.patron] || CRITERIOS.press;
  const estado = {
    inicio: null,
    lado: null,
    ladoPerdidoDesde: null,
    valores: [],
    rangoMin: null,
    rangoMax: null,
    suave: null,
    ultimoValor: null,
    intento: 0,
    fase: 'espera',
    actual: null,
    confirmacionAlta: 0,
    confirmacionBaja: 0,
    repeticiones: [],
    fallas: new Map(),
    lineas: [],
    framesValidos: 0,
    framesTotales: 0,
  };

  function rangoObservado() {
    if (estado.rangoMin === null || estado.rangoMax === null) return 0;
    return estado.rangoMax - estado.rangoMin;
  }

  function registrarCodigos(codigos, numero) {
    codigos.forEach((codigo) => {
      const actual = estado.fallas.get(codigo) || { codigo, repeticiones: 0, porcentaje: 0 };
      actual.repeticiones += 1;
      actual.porcentaje = estado.repeticiones.length
        ? Math.round((actual.repeticiones / estado.repeticiones.length) * 100)
        : 100;
      estado.fallas.set(codigo, actual);
      if (numero) actual.ultimaRepeticion = numero;
    });
  }

  function calibrar(valor) {
    estado.valores.push(valor);
    if (estado.valores.length > 900) estado.valores.shift();
    if (estado.valores.length < 24) return;
    const orden = [...estado.valores].sort((a, b) => a - b);
    const min = orden[Math.floor(orden.length * 0.05)];
    const max = orden[Math.min(orden.length - 1, Math.ceil(orden.length * 0.95))];
    if (max - min < 12) return;
    estado.rangoMin = min;
    estado.rangoMax = max;
  }

  function limites() {
    const rango = rangoObservado();
    const cierre = estado.intento === 2 ? 0.1 : 0.18;
    const apertura = estado.intento === 2 ? 0.58 : estado.intento === 1 ? 0.64 : 0.7;
    return { rango, bajo: rango * cierre, alto: rango * apertura };
  }

  function crearMuestra(m, valor, senal, ahora) {
    return {
      ...m,
      angulo: valor,
      senal,
      escala: m.escala || 0.3,
      tiempo: ahora,
    };
  }

  function cerrarRepeticion(ahora) {
    if (!estado.actual) return;
    const repeticion = estado.actual;
    const duracion = ahora - repeticion.inicio;
    const puntuacion = puntuarRepeticion(criterio, repeticion.muestras, duracion, rangoObservado());
    const valores = repeticion.muestras.map((m) => m.senal);
    const recorrido = Math.max(...valores) - Math.min(...valores);
    const valida =
      puntuacion.puntaje >= 65 &&
      puntuacion.amplitud >= 0.6 &&
      puntuacion.continuidad >= 0.6 &&
      puntuacion.estabilidad >= 0.5 &&
      puntuacion.tecnica >= 0.5 &&
      recorrido >= criterio.romMin * 0.8;
    const numero = estado.repeticiones.length + 1;
    estado.repeticiones.push({
      numero,
      valida,
      puntaje: puntuacion.puntaje,
      duracion_seg: Math.round(duracion / 100) / 10,
      notas: puntuacion.codigos.map(mensajePara),
      codigos: puntuacion.codigos,
    });
    registrarCodigos(puntuacion.codigos, numero);
    estado.actual = null;
    estado.fase = 'espera';
    estado.confirmacionAlta = 0;
    estado.confirmacionBaja = 0;
    estado.suave = limites().bajo;
  }

  function procesar(resultado, ahora) {
    estado.framesTotales += 1;
    const landmarks = resultado?.landmarks?.[0];
    if (!landmarks?.length) return false;
    if (!estado.inicio) estado.inicio = ahora;
    if (criterio.familia !== 'linea') {
      if (!estado.lado) {
        estado.lado = seleccionarLado(landmarks);
      } else if (visibilidadLado(landmarks, estado.lado) < 0.2) {
        if (!estado.ladoPerdidoDesde) estado.ladoPerdidoDesde = ahora;
        if (ahora - estado.ladoPerdidoDesde > 1200) {
          const otro = estado.lado === 'izquierda' ? 'derecha' : 'izquierda';
          if (visibilidadLado(landmarks, otro) > 0.35) {
            estado.lado = otro;
            estado.ladoPerdidoDesde = null;
          }
        }
      } else {
        estado.ladoPerdidoDesde = null;
      }
    }

    const m = puntos(ficha, landmarks, estado.lado);
    if (!m || m.visibilidad < 0.5) return false;
    estado.framesValidos += 1;
    const valor = m.angulo;
    if (estado.ultimoValor !== null && Math.abs(valor - estado.ultimoValor) > 55) return false;
    estado.ultimoValor = valor;
    calibrar(valor);
    if (!rangoObservado()) return true;

    const rango = rangoObservado();
    const senal = criterio.invertir ? estado.rangoMax - valor : valor - estado.rangoMin;
    estado.suave = estado.suave === null ? senal : estado.suave * 0.65 + senal * 0.35;

    if (criterio.familia === 'linea') {
      estado.lineas.push(crearMuestra(m, valor, senal, ahora));
      return true;
    }

    if (!estado.repeticiones.length && !estado.actual) {
      const segundos = (ahora - estado.inicio) / 1000;
      if (segundos > 14) estado.intento = 2;
      else if (segundos > 7) estado.intento = 1;
    }

    const { bajo, alto } = limites();
    const uMBRAL = Math.max(6, rango * 0.06);
    const muestra = crearMuestra(m, valor, senal, ahora);

    if (estado.fase === 'espera') {
      if (estado.suave >= bajo + uMBRAL) {
        estado.actual = { inicio: ahora, muestras: [muestra] };
        estado.fase = 'subiendo';
      }
      return true;
    }

    if (estado.fase === 'subiendo') {
      estado.actual?.muestras.push(muestra);
      if (estado.suave >= alto) {
        estado.confirmacionAlta += 1;
        if (estado.confirmacionAlta >= 2) estado.fase = 'bajando';
      } else {
        estado.confirmacionAlta = 0;
      }
      if (estado.actual && ahora - estado.actual.inicio > 6500) {
        estado.actual = null;
        estado.fase = 'espera';
        estado.confirmacionAlta = 0;
      }
      return true;
    }

    if (estado.fase === 'bajando') {
      if (!estado.actual) {
        estado.fase = 'espera';
        return true;
      }
      estado.actual.muestras.push(muestra);
      if (estado.suave <= bajo) {
        estado.confirmacionBaja += 1;
        if (estado.confirmacionBaja >= 2) {
          cerrarRepeticion(ahora);
          return true;
        }
      } else {
        estado.confirmacionBaja = 0;
      }
      if (ahora - estado.actual.inicio > 9000) cerrarRepeticion(ahora);
    }
    return true;
  }

  function finalizar(ahora = performance.now()) {
    if (estado.actual?.muestras.length) cerrarRepeticion(ahora);
    const visibilidad = estado.framesTotales ? (estado.framesValidos / estado.framesTotales) * 100 : 0;
    if (criterio.familia === 'linea') {
      const resumen = crearResumenLinea(estado.lineas);
      return {
        ...resumen,
        duracion_seg: estado.inicio ? Math.round((ahora - estado.inicio) / 1000) : 0,
        patron: ficha?.patron,
        vista: ficha?.vista,
        visibilidad_pct: limitar(Math.round(visibilidad)),
        limitado: Boolean(criterio.limitado),
        modelo_version: 'pose-lite-1',
      };
    }

    const total = estado.repeticiones.length;
    const validas = estado.repeticiones.filter((rep) => rep.valida);
    const precision = total
      ? Math.round(estado.repeticiones.reduce((suma, rep) => suma + rep.puntaje, 0) / total)
      : 0;
    const fallas = [...estado.fallas.values()].sort((a, b) => b.repeticiones - a.repeticiones).slice(0, 4);
    const mensajes = [];
    if (!validas.length) mensajes.push(mensajePara('MOVIMIENTO_NO_RECONOCIDO'));
    fallas.slice(0, 3).forEach((falla) => mensajes.push(mensajePara(falla.codigo)));
    if (visibilidad < 60) {
      mensajes.push('No pudimos observar todo el movimiento. Repite con más luz y todo el cuerpo en cuadro.');
    }
    const confiabilidad =
      visibilidad >= 60 && precision >= 70 && validas.length >= 3
        ? 'alta'
        : visibilidad >= 50 && precision >= 50 && validas.length >= 1
          ? 'media'
          : 'baja';

    return {
      repeticiones: validas.length,
      repeticiones_detectadas: total,
      precision_pct: limitar(precision),
      visibilidad_pct: limitar(Math.round(visibilidad)),
      confiabilidad,
      fallas,
      mensajes: [...new Set(mensajes)].slice(0, 3),
      repeticiones_detalle: estado.repeticiones,
      duracion_seg: estado.inicio ? Math.round((ahora - estado.inicio) / 1000) : 0,
      patron: ficha?.patron,
      vista: ficha?.vista,
      limitado: Boolean(criterio.limitado),
      modelo_version: 'pose-lite-1',
    };
  }

  return { procesar, finalizar };
}
