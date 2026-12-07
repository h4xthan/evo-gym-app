import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DrawingUtils, FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { AppLayout, PageHeader } from '../components/Layout.jsx';
import DemoPatron from '../components/DemoPatron.jsx';
import GuiaCorporal from '../components/GuiaCorporal.jsx';
import Origen from '../components/Origen.jsx';
import { Button, Card, Eyebrow, ProgressBar } from '../components/ui.jsx';
import { IconCheck, IconClock, IconPlay, IconShield } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { crearAnalizador } from '../lib/pose.js';
import { DURACIONES, mensajePara, obtenerFicha } from '../lib/tecnica.js';
import {
  eliminarAnalisisPendiente,
  guardarAnalisisCache,
  guardarAnalisisPendiente,
} from '../lib/offline.js';
import { useUi } from '../context/UiContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function uuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function textoError(err) {
  if (!err) return 'Error desconocido';
  return err?.message || (typeof err === 'string' ? err : String(err));
}

async function esperarVideoListo(video, espera = 8000) {
  const inicio = performance.now();
  while (
    (video.readyState < 2 || !video.videoWidth || !video.videoHeight) &&
    performance.now() - inicio < espera
  ) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    const err = new Error('La cámara no entregó imágenes con tamaño válido.');
    err.name = 'NotReadableError';
    throw err;
  }
}

function dibujar(video, canvas, resultado) {
  const ctx = canvas?.getContext('2d');
  if (!ctx || !video.videoWidth) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  const util = new DrawingUtils(ctx);
  for (const landmarks of resultado?.landmarks || []) {
    util.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS, {
      color: 'var(--accent)',
      lineWidth: 3,
    });
    util.drawLandmarks(landmarks, {
      color: 'var(--text)',
      fillColor: 'var(--accent)',
      radius: 3,
    });
  }
  ctx.restore();
}

export default function TecnicaEjercicio() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { mostrarAviso, online } = useUi();
  const { usuario } = useAuth();
  const premium = Boolean(usuario?.premium);
  const [ejercicio, setEjercicio] = useState(null);
  const [ficha, setFicha] = useState(null);
  const [fase, setFase] = useState('demo');
  const [duracion, setDuracion] = useState(60);
  const [vista, setVista] = useState('lateral');
  const [restante, setRestante] = useState(60);
  const [resultado, setResultado] = useState(null);
  const [estadoGuardado, setEstadoGuardado] = useState('');
  const [error, setError] = useState('');
  const [preparando, setPreparando] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const landmarkerRef = useRef(null);
  const rafRef = useRef(null);
  const analizadorRef = useRef(null);
  const activoRef = useRef(false);
  const inicioRef = useRef(0);
  const transcurridoRef = useRef(0);
  const ultimoRestanteRef = useRef(null);
  const fallosFrameRef = useRef(0);
  const ultimoErrorRef = useRef('');
  const ultimoTimestampRef = useRef(0);
  const wakeLockRef = useRef(null);

  const detener = useCallback(() => {
    activoRef.current = false;
    fallosFrameRef.current = 0;
    ultimoErrorRef.current = '';
    ultimoTimestampRef.current = 0;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (landmarkerRef.current) {
      landmarkerRef.current.close?.();
      landmarkerRef.current = null;
    }
    if (wakeLockRef.current) {
      const liberar = wakeLockRef.current.release?.();
      liberar?.catch?.(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  useEffect(() => () => detener(), [detener]);

  useEffect(() => {
    if (!premium && fase !== 'demo') {
      detener();
      setFase('demo');
    }
  }, [premium, fase, detener]);

  useEffect(() => {
    let vivo = true;
    api
      .get(`/api/ejercicios?id=${id}`)
      .then((res) => {
        const encontrado = (res.ejercicios || []).find((e) => e.id === Number(id));
        if (!vivo) return;
        if (!encontrado || encontrado.categoria === 'personalizado') {
          setError('Este ejercicio no tiene análisis de técnica disponible.');
          return;
        }
        const configuracion = obtenerFicha(encontrado);
        setEjercicio(encontrado);
        setFicha(configuracion);
        setVista(configuracion.vista);
      })
      .catch((err) => {
        if (vivo) setError(err.message);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  async function crearLandmarker() {
    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
    return PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: '/models/pose_landmarker_lite.task',
        delegate: 'CPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  async function guardarResultado(resumen) {
    const analisisId = uuid();
    const registro = {
      analisis_id: analisisId,
      ejercicio_id: ejercicio.id,
      ejercicio_nombre: ejercicio.nombre,
      grupo_muscular: ejercicio.grupo_muscular,
      equipo: ejercicio.equipo,
      patron: ficha.patron,
      vista,
      fecha: new Date().toISOString(),
      modelo_version: 'pose-lite-v1',
      sincronizado_desde: online ? 'online' : 'offline',
      ...resumen,
    };
    await guardarAnalisisPendiente(registro);
    setResultado({ ...registro, estado: 'pendiente' });
    setEstadoGuardado('Guardado en este dispositivo.');
    setFase('resultado');
    if (!online) {
      mostrarAviso('Análisis guardado en el dispositivo. Se sincronizará al volver la conexión.', 'info');
      return;
    }
    try {
      const res = await api.post('/api/tecnica', registro);
      await guardarAnalisisCache({
        ...(res.analisis || registro),
        analisis_id: analisisId,
        fecha: registro.fecha,
        estado: 'guardado',
      });
      await eliminarAnalisisPendiente(analisisId);
      setResultado({ ...registro, estado: 'guardado' });
      setEstadoGuardado('Guardado en tu historial.');
    } catch (err) {
      if (err.status >= 400 && err.status < 500) {
        await eliminarAnalisisPendiente(analisisId);
        setEstadoGuardado('No se pudo guardar en el servidor.');
      }
      mostrarAviso('El análisis se conservó en tu dispositivo.', 'info');
    }
  }

  function finalizarSesion(motivo = '') {
    detener();
    const resumen = analizadorRef.current?.finalizar(performance.now()) || {
      duracion_seg: Math.round(transcurridoRef.current),
      repeticiones: 0,
      repeticiones_detectadas: 0,
      repeticiones_detalle: [],
      visibilidad_pct: 0,
      precision_pct: 0,
      confiabilidad: 'baja',
      fallas: [],
      mensajes: [],
    };
    if (resumen.limitado) resumen.mensajes.push(mensajePara('ANALISIS_LIMITADO'));
    if (motivo || resumen.visibilidad_pct < 60) {
      resumen.mensajes = [
        'No pudimos observar tu movimiento con claridad. Repite con más luz y mantén todo el cuerpo en cuadro.',
        ...resumen.mensajes,
      ];
    }
    resumen.mensajes = [...new Set(resumen.mensajes)].slice(0, 3);
    guardarResultado(resumen);
  }

  function bucle() {
    if (!activoRef.current) return;
    const ahora = performance.now();
    transcurridoRef.current = (ahora - inicioRef.current) / 1000;
    const video = videoRef.current;
    if (
      !video ||
      !landmarkerRef.current ||
      video.readyState < 2 ||
      !video.videoWidth ||
      !video.videoHeight
    ) {
      rafRef.current = requestAnimationFrame(bucle);
      return;
    }
    if (ahora - ultimoTimestampRef.current < 50) {
      rafRef.current = requestAnimationFrame(bucle);
      return;
    }
    const marca = Math.max(ahora, ultimoTimestampRef.current + 1);
    ultimoTimestampRef.current = marca;
    let salida;
    try {
      salida = landmarkerRef.current.detectForVideo(video, marca);
      fallosFrameRef.current = 0;
    } catch (err) {
      ultimoErrorRef.current = textoError(err);
      fallosFrameRef.current += 1;
      if (fallosFrameRef.current > 15) {
        finalizarSesion(ultimoErrorRef.current);
        return;
      }
      rafRef.current = requestAnimationFrame(bucle);
      return;
    }
    if (salida) {
      try {
        dibujar(video, canvasRef.current, salida);
      } catch (err) {
        ultimoErrorRef.current = textoError(err);
      }
      try {
        analizadorRef.current?.procesar(salida, ahora);
      } catch (err) {
        ultimoErrorRef.current = textoError(err);
      }
    }
    const restanteActual = Math.max(0, Math.ceil(duracion - transcurridoRef.current));
    if (restanteActual !== ultimoRestanteRef.current) {
      ultimoRestanteRef.current = restanteActual;
      setRestante(restanteActual);
    }
    if (transcurridoRef.current >= duracion) {
      finalizarSesion();
      return;
    }
    rafRef.current = requestAnimationFrame(bucle);
  }

  useEffect(() => {
    if (fase !== 'sesion') return undefined;
    let cancelado = false;
    (async () => {
      const video = videoRef.current;
      const stream = streamRef.current;
      if (!video || !stream) throw new Error('La cámara no está lista.');
      video.srcObject = stream;
      await video.play();
      await esperarVideoListo(video);
      if (cancelado) return;
      if (canvasRef.current) {
        canvasRef.current.width = video.videoWidth;
        canvasRef.current.height = video.videoHeight;
      }
      try {
        wakeLockRef.current = await navigator.wakeLock?.request?.('screen');
      } catch {
        wakeLockRef.current = null;
      }
      analizadorRef.current = crearAnalizador(ficha);
      inicioRef.current = performance.now();
      transcurridoRef.current = 0;
      ultimoRestanteRef.current = null;
      ultimoTimestampRef.current = 0;
      setRestante(duracion);
      activoRef.current = true;
      rafRef.current = requestAnimationFrame(bucle);
    })().catch((err) => {
      if (cancelado) return;
      detener();
      setFase('demo');
      const mensaje = textoError(err);
      setError(mensaje);
      mostrarAviso(mensaje, 'error');
    });
    return () => {
      cancelado = true;
    };
  }, [fase]);

  async function iniciar() {
    if (!ejercicio || !ficha) return;
    if (window.isSecureContext === false) {
      setError('La cámara necesita HTTPS. Usa localhost o una URL https; con http://IP el navegador la bloquea.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Este navegador no expone la cámara. Abre la app por HTTPS y revisa los permisos.');
      return;
    }
    setPreparando(true);
    setError('');
    let stream;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
          audio: false,
        });
      } catch (err) {
        if (err?.name === 'OverconstrainedError' || err?.name === 'TypeError') {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw err;
        }
      }
      const landmarker = await crearLandmarker();
      streamRef.current = stream;
      landmarkerRef.current = landmarker;
      setRestante(duracion);
      setFase('sesion');
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      detener();
      const nombre = err?.name;
      let mensaje = 'No se pudo iniciar la cámara. Revisa permisos e intenta de nuevo.';
      if (nombre === 'NotAllowedError' || nombre === 'PermissionDeniedError') {
        mensaje = 'Necesitas permitir el acceso a la cámara para analizar tu técnica.';
      } else if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError') {
        mensaje = 'No encontramos una cámara disponible en este dispositivo.';
      } else if (nombre === 'NotReadableError' || nombre === 'TrackStartError') {
        mensaje = 'La cámara está ocupada o no entregó imágenes. Cierra otra app que la esté usando.';
      } else if (nombre === 'SecurityError') {
        mensaje = 'La cámara está bloqueada por seguridad. Abre la app por HTTPS.';
      }
      ultimoErrorRef.current = textoError(err);
      setError(mensaje);
      mostrarAviso(mensaje, 'error');
    } finally {
      setPreparando(false);
    }
  }

  if (!ejercicio && !error) {
    return (
      <AppLayout nav={false}>
        <Card>
          <p className="muted">Cargando ejercicio…</p>
        </Card>
      </AppLayout>
    );
  }

  if (error && !ejercicio) {
    return (
      <AppLayout nav={false}>
        <PageHeader eyebrow="TÉCNICA EVO" title="NO DISPONIBLE" onBack={() => navigate('/tecnica')} />
        <Card>
          <p className="muted">{error}</p>
          <Button className="mt-12" onClick={() => navigate('/tecnica')}>VOLVER AL CATÁLOGO</Button>
        </Card>
      </AppLayout>
    );
  }

  if (!premium && ejercicio) {
    return (
      <AppLayout>
        <PageHeader
          eyebrow="GUÍA EVO"
          title={ejercicio.nombre.toUpperCase()}
          subtitle={`${ejercicio.grupo_muscular} · ${ejercicio.equipo}`}
          onBack={() => navigate('/tecnica')}
        />
        <GuiaCorporal ejercicio={ejercicio} ficha={ficha} />
        <Origen tidb={['ejercicios']} />
      </AppLayout>
    );
  }

  if (fase === 'resultado' && resultado) {
    const precision = Math.min(100, Math.round(resultado.precision_pct || 0));
    return (
      <AppLayout nav={false}>
        <PageHeader
          eyebrow="RESULTADO"
          title="TU TÉCNICA"
          subtitle={ejercicio.nombre}
          onBack={() => navigate('/tecnica')}
        />
        <Card className="mb-12">
          <span className="eyebrow">RESUMEN DEL ANÁLISIS</span>
          <div className="tecnica-resultados mt-8">
            <div>
              <strong>
                {resultado.repeticiones || 0}
                {resultado.repeticiones_detectadas ? `/${resultado.repeticiones_detectadas}` : ''}
              </strong>
              <span className="muted">VÁLIDAS / DETECTADAS</span>
            </div>
            <div>
              <strong>{resultado.duracion_seg || 0}s</strong>
              <span className="muted">DURACIÓN</span>
            </div>
            <div>
              <strong>{precision}%</strong>
              <span className="muted">PRECISIÓN</span>
            </div>
            <div>
              <strong>{resultado.visibilidad_pct || 0}%</strong>
              <span className="muted">VISIBLE</span>
            </div>
          </div>
          <ProgressBar value={precision} className="mt-12" />
          <p className="muted mt-8">Confiabilidad: {resultado.confiabilidad || 'media'}</p>
          {resultado.limitado && (
            <p className="tecnica-limitado mt-8">{mensajePara('ANALISIS_LIMITADO')}</p>
          )}
          <p className="tecnica-guardado mt-8">
            <IconCheck /> {estadoGuardado}
          </p>
        </Card>
        <Card className="mb-12">
          <span className="eyebrow">PARA CORREGIR</span>
          <ul className="tecnica-mensajes mt-8">
            {(resultado.mensajes || []).map((mensaje, i) => (
              <li key={`${mensaje}-${i}`}>
                <span className="tecnica-mensaje__num">{String(i + 1).padStart(2, '0')}</span>
                <span>{mensaje}</span>
              </li>
            ))}
          </ul>
        </Card>
        {(resultado.repeticiones_detalle || []).length > 0 && (
          <Card className="mb-12">
            <span className="eyebrow">REPETICIÓN A REPETICIÓN</span>
            <ul className="tecnica-reps mt-8">
              {resultado.repeticiones_detalle.map((rep) => (
                <li key={rep.numero} className={`tecnica-rep ${rep.valida ? 'tecnica-rep--ok' : ''}`}>
                  <div className="row gap-8">
                    <strong>REP {String(rep.numero).padStart(2, '0')}</strong>
                    <span className="grow muted">
                      {rep.valida ? 'BIEN' : 'A MEJORAR'}{rep.duracion_seg ? ` · ${rep.duracion_seg}s` : ''}
                    </span>
                    <strong>{rep.puntaje || 0}%</strong>
                  </div>
                  {(rep.notas || []).length > 0 && (
                    <ul className="tecnica-rep__notas">
                      {rep.notas.map((nota, i) => <li key={`${rep.numero}-${i}`}>{nota}</li>)}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <div className="row gap-8">
          <Button className="grow" variant="secondary" onClick={() => setFase('demo')}>
            REPETIR
          </Button>
          <Button className="grow" onClick={() => navigate('/tecnica')}>
            VOLVER
          </Button>
        </div>
        <Origen mongo={['analisis_tecnica']} />
      </AppLayout>
    );
  }

  if (fase === 'sesion') {
    const progreso = Math.round(((duracion - restante) / duracion) * 100);
    return (
      <AppLayout nav={false}>
        <PageHeader
          eyebrow="ANÁLISIS ACTIVO"
          title="MANTÉN TU RITMO"
          subtitle="Haz el ejercicio con normalidad. No mires la pantalla."
        />
        <Card className="tecnica-camara mb-12">
          <video ref={videoRef} className="tecnica-video" muted playsInline autoPlay />
          <canvas ref={canvasRef} className="tecnica-canvas" />
          <span className="offline-pill tecnica-grabando">ANALIZANDO</span>
        </Card>
        <Card className="mb-12">
          <div className="tecnica-cronometro">
            <IconClock />
            <strong>{String(restante).padStart(2, '0')}s</strong>
            <span className="muted">DE {duracion}s</span>
          </div>
          <ProgressBar value={progreso} className="mt-12" />
          <p className="muted mt-8">Vista {vista}. Coloca la cámara estable y mantén el cuerpo en cuadro.</p>
          {error && <p className="error-text mt-8">{error}</p>}
        </Card>
        <div className="row gap-8">
          <Button className="grow" variant="secondary" onClick={() => { detener(); setFase('demo'); }}>
            CANCELAR
          </Button>
          <Button className="grow" onClick={finalizarSesion}>
            TERMINAR AHORA
          </Button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout nav={false}>
      <PageHeader
        eyebrow="CÓMO SE HACE"
        title={ejercicio.nombre.toUpperCase()}
        subtitle={`${ejercicio.grupo_muscular} · ${ejercicio.equipo}`}
        onBack={() => navigate('/tecnica')}
      />
      <Card className="mb-12">
        <DemoPatron patron={ficha.patron} />
        <div className="row mt-8">
          <Eyebrow>{ficha.titulo.toUpperCase()}</Eyebrow>
          <span className="tecnica-nivel">
            {ficha.nivel === 'detallado' ? 'ANÁLISIS DETALLADO' : 'ANÁLISIS GENERAL'}
          </span>
        </div>
        <ul className="tecnica-puntos mt-12">
          {ficha.puntos.map((punto) => (
            <li key={punto}>
              <IconCheck /> {punto}
            </li>
          ))}
        </ul>
        {ficha.nivel === 'general' && (
          <p className="muted mt-12">
            En este ejercicio el análisis es general: se revisan postura, control y rango aproximado.
          </p>
        )}
      </Card>
      <Card className="mb-12">
        <span className="eyebrow">DURACIÓN DEL ANÁLISIS</span>
        <div className="tecnica-opciones mt-8">
          {DURACIONES.map((segundos) => (
            <button
              key={segundos}
              type="button"
              className={`chip ${duracion === segundos ? 'chip--active' : ''}`}
              onClick={() => setDuracion(segundos)}
            >
              {segundos}s
            </button>
          ))}
        </div>
        <span className="eyebrow mt-16">VISTA DE CÁMARA</span>
        <div className="tecnica-opciones mt-8">
          {['lateral', 'frontal'].map((opcion) => (
            <button
              key={opcion}
              type="button"
              className={`chip ${vista === opcion ? 'chip--active' : ''}`}
              onClick={() => setVista(opcion)}
            >
              {opcion.toUpperCase()}
            </button>
          ))}
        </div>
      </Card>
      <Card className="mb-12">
        <div className="row">
          <IconShield />
          <p className="muted grow">
            El sistema observará tu ejecución durante {duracion} segundos sin mostrar correcciones en vivo.
            Al terminar verás una lista de ajustes. No se guarda video.
          </p>
        </div>
        {error && <p className="error-text mt-8">{error}</p>}
        <Button className="btn--full mt-12" onClick={iniciar} disabled={preparando}>
          <IconPlay /> {preparando ? 'PREPARANDO CÁMARA…' : 'ANALIZAR MI TÉCNICA'}
        </Button>
      </Card>
      <Origen tidb={['ejercicios']} mongo={['analisis_tecnica']} />
    </AppLayout>
  );
}
