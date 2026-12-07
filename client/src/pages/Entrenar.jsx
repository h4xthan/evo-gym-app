import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import Sheet from '../components/Sheet.jsx';
import { Button, Card, Eyebrow, Field, Input, ProgressBar, Toggle, WeekSchedule } from '../components/ui.jsx';
import {
  IconCheck,
  IconClock,
  IconPause,
  IconPlay,
  IconPlus,
  IconSearch,
  IconWifiOff,
} from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import {
  desmarcarEnCurso,
  eliminarPendiente,
  guardarPendiente,
  guardarResumenLocal,
  marcarEnCurso,
  obtenerRutinasCache,
} from '../lib/offline.js';
import { cronometro, numero } from '../lib/format.js';
import { useUi } from '../context/UiContext.jsx';

function uuid() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function rutinaCache(params) {
  const id = Number(params.get('rutina'));
  if (!id) return null;
  try {
    const lista = JSON.parse(localStorage.getItem('evo-rutinas') || '[]');
    return lista.find((r) => r.id === id) || null;
  } catch {
    return null;
  }
}

function catalogoCache() {
  try {
    return JSON.parse(localStorage.getItem('evo-ejercicios') || '[]');
  } catch {
    return [];
  }
}

function esPredeterminada(rutina) {
  return Boolean(rutina?.predeterminada) || ['Torso A', 'Pierna B'].includes(rutina?.nombre);
}

function totalEjercicios(rutina) {
  return rutina?.total_ejercicios ?? rutina?.ejercicios?.length ?? 0;
}

function totalSeries(rutina) {
  return rutina?.total_series ?? (rutina?.ejercicios || []).reduce((a, e) => a + Number(e.series_objetivo || 0), 0);
}

function planRegresoCache() {
  try {
    return JSON.parse(localStorage.getItem('evo-plan-regreso') || 'null');
  } catch {
    return null;
  }
}

function rutinaDesdePlan(plan) {
  return {
    id: plan.rutina_id,
    nombre: plan.rutina_nombre,
    predeterminada: true,
    ejercicios: (plan.ejercicios || []).map((e) => ({
      ...e,
      equipo: e.equipo || '',
      series_objetivo: e.series_objetivo || 2,
      peso_inicial: e.peso_sugerido,
    })),
  };
}

function construirEstado(rutina, minima) {
  const lista = minima ? rutina.ejercicios.slice(0, 3) : rutina.ejercicios;
  return lista.map((e) => ({
    ejercicio_id: e.ejercicio_id,
    nombre: e.nombre,
    grupo_muscular: e.grupo_muscular,
    equipo: e.equipo,
    series: Array.from({ length: minima ? Math.min(2, e.series_objetivo) : e.series_objetivo }).map(
      (_, i) => ({
        tipo: i === e.series_objetivo - 1 && e.series_objetivo > 2 && !minima ? 'Dropset' : 'Normal',
        reps: e.reps_objetivo,
        peso_kg: e.peso_inicial || 0,
        rpe: 8,
        completada: false,
      }),
    ),
  }));
}

export default function Entrenar() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rutinaIdParam = Number(params.get('rutina'));
  const esRegreso = params.get('regreso') === '1';
  const minimaParam = params.get('minima') === '1';
  const inicioAutomatico = esRegreso || Boolean(rutinaIdParam);
  const { online, mostrarAviso } = useUi();
  const [rutinas, setRutinas] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-rutinas') || '[]');
    } catch {
      return [];
    }
  });
  const [sesionActiva, setSesionActiva] = useState(inicioAutomatico);
  const [rutina, setRutina] = useState(() => {
    const plan = esRegreso ? planRegresoCache() : null;
    if (esRegreso && plan?.ejercicios?.length) return rutinaDesdePlan(plan);
    return inicioAutomatico ? rutinaCache(params) : null;
  });
  const [minima, setMinima] = useState(esRegreso || minimaParam);
  const [ejercicios, setEjercicios] = useState(() => {
    const plan = esRegreso ? planRegresoCache() : null;
    if (esRegreso && plan?.ejercicios?.length) return construirEstado(rutinaDesdePlan(plan), true);
    const cache = inicioAutomatico ? rutinaCache(params) : null;
    return cache?.ejercicios?.length ? construirEstado(cache, minimaParam) : [];
  });
  const [notas, setNotas] = useState('');
  const [segundos, setSegundos] = useState(0);
  const [descanso, setDescanso] = useState(90);
  const [descansoActivo, setDescansoActivo] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [cargando, setCargando] = useState(inicioAutomatico && !rutina);
  const [error, setError] = useState('');
  const [sheetCrear, setSheetCrear] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const [catalogo, setCatalogo] = useState(catalogoCache);
  const [busquedaEjercicio, setBusquedaEjercicio] = useState('');
  const [nuevaRutina, setNuevaRutina] = useState({ nombre: '', descripcion: '' });
  const [ejerciciosNuevos, setEjerciciosNuevos] = useState([]);
  const [guardandoRutina, setGuardandoRutina] = useState(false);
  const inicio = useRef(new Date());

  function iniciar(seleccion, modoMinima) {
    if (!seleccion?.ejercicios?.length) return false;
    setRutina(seleccion);
    setEjercicios(construirEstado(seleccion, modoMinima));
    setMinima(modoMinima);
    setNotas('');
    setSegundos(0);
    setDescanso(90);
    setDescansoActivo(true);
    inicio.current = new Date();
    setSesionActiva(true);
    setError('');
    return true;
  }

  async function cargar() {
    setCargando(true);
    setError('');
    if (esRegreso) {
      let plan = null;
      try {
        const res = await api.get('/api/riesgo/regreso');
        plan = res.plan;
        if (plan?.ejercicios?.length) {
          localStorage.setItem('evo-plan-regreso', JSON.stringify(plan));
        }
      } catch (err) {
        setError(err.message);
      }
      if (!plan?.ejercicios?.length) plan = planRegresoCache();
      if (plan?.ejercicios?.length) {
        iniciar(rutinaDesdePlan(plan), true);
        setCargando(false);
        return;
      }
      setSesionActiva(false);
    }

    let lista = [];
    try {
      const res = await api.get('/api/rutinas');
      lista = res.rutinas || [];
    } catch (err) {
      if (!error) setError(err.message);
      lista = await obtenerRutinasCache().catch(() => []);
    }
    setRutinas(lista);
    localStorage.setItem('evo-rutinas', JSON.stringify(lista));

    if (rutinaIdParam) {
      const encontrada = lista.find((r) => r.id === rutinaIdParam);
      if (!iniciar(encontrada, minimaParam)) {
        setSesionActiva(false);
        setError('No encontramos esa rutina. Elige una para continuar.');
      }
    } else {
      setSesionActiva(false);
    }
    setCargando(false);
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!sesionActiva) return;
    const id = setInterval(() => {
      setSegundos((s) => s + 1);
      setDescanso((d) => (descansoActivo && d > 0 ? d - 1 : d));
    }, 1000);
    return () => clearInterval(id);
  }, [sesionActiva, descansoActivo]);

  const visibles = useMemo(() => {
    if (!minima) return ejercicios;
    return ejercicios.slice(0, 3).map((e) => ({ ...e, series: e.series.slice(0, 2) }));
  }, [ejercicios, minima]);

  const totalSeriesSesion = visibles.reduce((a, e) => a + e.series.length, 0);
  const completadas = visibles.reduce(
    (a, e) => a + e.series.filter((s) => s.completada).length,
    0,
  );
  const ejerciciosConSeries = visibles.filter((e) => e.series.some((s) => s.completada)).length;

  function actualizarSerie(exIdx, setIdx, campo, valor) {
    setEjercicios((prev) =>
      prev.map((ex, i) =>
        i === exIdx
          ? {
              ...ex,
              series: ex.series.map((s, j) => (j === setIdx ? { ...s, [campo]: valor } : s)),
            }
          : ex,
      ),
    );
  }

  function alternarCompletada(exIdx, setIdx) {
    setEjercicios((prev) =>
      prev.map((ex, i) =>
        i === exIdx
          ? {
              ...ex,
              series: ex.series.map((s, j) =>
                j === setIdx ? { ...s, completada: !s.completada } : s,
              ),
            }
          : ex,
      ),
    );
    setDescanso(90);
    setDescansoActivo(true);
  }

  function cambiarMinima(valor) {
    setMinima(valor);
    if (rutina) setEjercicios(construirEstado(rutina, valor));
    setDescanso(90);
    setDescansoActivo(true);
  }

  async function abrirCrearRutina() {
    setSheetCrear(true);
    setError('');
    if (catalogo.length) return;
    try {
      const res = await api.get('/api/ejercicios');
      setCatalogo(res.ejercicios || []);
    } catch {
      setCatalogo(catalogoCache());
    }
  }

  function agregarEjercicioNuevo(ejercicio) {
    setEjerciciosNuevos((prev) => [
      ...prev,
      {
        ejercicio_id: ejercicio.id,
        nombre: ejercicio.nombre,
        grupo_muscular: ejercicio.grupo_muscular,
        equipo: ejercicio.equipo,
        series_objetivo: 3,
        reps_objetivo: 10,
        peso_inicial: 0,
      },
    ]);
  }

  function actualizarEjercicioNuevo(idx, campo, valor) {
    setEjerciciosNuevos((prev) =>
      prev.map((e, i) => (i === idx ? { ...e, [campo]: valor } : e)),
    );
  }

  async function guardarNuevaRutina(e) {
    e.preventDefault();
    if (!nuevaRutina.nombre.trim()) {
      mostrarAviso('Ponle un nombre a tu rutina.', 'error');
      return;
    }
    if (!ejerciciosNuevos.length) {
      mostrarAviso('Agrega al menos un ejercicio.', 'error');
      return;
    }
    setGuardandoRutina(true);
    try {
      const res = await api.post('/api/rutinas', {
        nombre: nuevaRutina.nombre.trim(),
        descripcion: nuevaRutina.descripcion.trim(),
        ejercicios: ejerciciosNuevos.map((e) => ({
          ejercicio_id: e.ejercicio_id,
          series_objetivo: Number(e.series_objetivo) || 3,
          reps_objetivo: Number(e.reps_objetivo) || 10,
          peso_inicial: Number(e.peso_inicial) || 0,
        })),
      });
      const creada = res.rutina;
      setRutinas((prev) => [...prev, creada]);
      localStorage.setItem('evo-rutinas', JSON.stringify([...rutinas, creada]));
      setSheetCrear(false);
      setNuevaRutina({ nombre: '', descripcion: '' });
      setEjerciciosNuevos([]);
      setBusquedaEjercicio('');
      mostrarAviso('Rutina creada. ¡A entrenar!', 'success');
      if (!iniciar(creada, minimaParam)) setSesionActiva(false);
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setGuardandoRutina(false);
    }
  }

  function descartarSesion() {
    setConfirmarSalida(false);
    setSesionActiva(false);
    setRutina(null);
    setEjercicios([]);
    setNotas('');
    setSegundos(0);
    setDescanso(90);
    setDescansoActivo(true);
    setMinima(minimaParam);
    inicio.current = new Date();
    mostrarAviso('Sesión descartada. Tu rutina no se modificó.', 'info');
  }

  async function finalizar() {
    if (completadas === 0) {
      mostrarAviso('Marca al menos una serie completada para guardar.', 'info');
      return;
    }
    setEnviando(true);
    const logId = uuid();
    const duracion = Math.max(1, Math.round(segundos / 60));
    const payload = {
      log_id: logId,
      rutina_id: rutina?.id,
      rutina_nombre: rutina?.nombre,
      inicio: inicio.current.toISOString(),
      duracion_min: duracion,
      modo: minima ? 'sesion_minima' : 'completo',
      notas,
      ejercicios: visibles.map((e) => ({
        ejercicio_id: e.ejercicio_id,
        nombre: e.nombre,
        grupo_muscular: e.grupo_muscular,
        series: e.series.map((s) => ({
          tipo: s.tipo,
          reps: Number(s.reps) || 0,
          peso_kg: Number(s.peso_kg) || 0,
          rpe: Number(s.rpe) || undefined,
          completada: s.completada,
        })),
      })),
    };

    const volumen = visibles.reduce(
      (acc, e) =>
        acc +
        e.series.reduce(
          (a, s) => a + (s.completada ? (Number(s.peso_kg) || 0) * (Number(s.reps) || 0) : 0),
          0,
        ),
      0,
    );
    const local = {
      resumen: {
        log_id: logId,
        rutina_id: rutina?.id,
        rutina_nombre: rutina?.nombre,
        fecha_inicio: inicio.current.toISOString(),
        duracion_min: duracion,
        series_planificadas: totalSeriesSesion,
        series_completadas: completadas,
        porcentaje_series: totalSeriesSesion ? Math.round((completadas / totalSeriesSesion) * 100) : 0,
        volumen_total: Math.round(volumen),
        prs: 0,
        modo: minima ? 'sesion_minima' : 'completo',
      },
      records: [],
      pendiente: true,
    };

    try {
      await guardarPendiente(payload);
    } catch {
      mostrarAviso('No pudimos guardar la sesión en el dispositivo.', 'error');
      setEnviando(false);
      return;
    }

    marcarEnCurso(logId);
    try {
      const res = await api.post('/api/sesiones', payload);
      await guardarResumenLocal(logId, { ...res, pendiente: !res.log_guardado });
      if (res.log_guardado) await eliminarPendiente(logId);
      navigate(`/resumen/${logId}${res.log_guardado ? '' : '?pendiente=1'}`, {
        replace: true,
      });
    } catch (err) {
      if (err.status && err.status >= 400 && err.status < 500) {
        await eliminarPendiente(logId).catch(() => {});
        mostrarAviso(err.message, 'error');
        setEnviando(false);
        return;
      }
      try {
        const cache = JSON.parse(localStorage.getItem('evo-inicio') || 'null');
        local.racha = cache?.racha
          ? { ...cache.racha, sesiones_semana: (cache.racha.sesiones_semana || 0) + 1 }
          : null;
        await guardarResumenLocal(logId, local);
        mostrarAviso('Sin conexión · sesión guardada en el dispositivo.', 'success');
        navigate(`/resumen/${logId}?pendiente=1`, { replace: true });
      } catch {
        mostrarAviso('No pudimos guardar la sesión. Intenta de nuevo.', 'error');
      }
    } finally {
      desmarcarEnCurso(logId);
      setEnviando(false);
    }
  }

  if (cargando && !rutinas.length) {
    return (
      <AppLayout>
        <div className="skeleton" />
        <div className="skeleton" />
      </AppLayout>
    );
  }

  if (!sesionActiva) {
    const predeterminadas = rutinas.filter(esPredeterminada);
    const propias = rutinas.filter((r) => !esPredeterminada(r));
    const filtradas = catalogo.filter((e) =>
      e.nombre.toLowerCase().includes(busquedaEjercicio.trim().toLowerCase()),
    );

    let cacheInicio = null;
    try {
      cacheInicio = JSON.parse(localStorage.getItem('evo-inicio') || 'null');
    } catch {
      cacheInicio = null;
    }
    const semana = cacheInicio?.semana || [];
    const diaHoy = semana.find((d) => d.es_hoy);
    const recomendada =
      rutinas.find((r) => r.id === cacheInicio?.entrenamiento_hoy?.id) || predeterminadas[0] || rutinas[0];

    const tarjetaRutina = (r) => {
      const recomendadaActual = recomendada?.id === r.id;
      return (
        <Card key={r.id} className={`routine-mini ${recomendadaActual ? 'routine-mini--feature' : ''}`}>
          <div className="routine-mini__top">
            <span className="routine-mini__tag">{esPredeterminada(r) ? 'EVO' : 'MÍA'}</span>
            {recomendadaActual && <span className="routine-mini__hoy">HOY</span>}
          </div>
          <div className="routine-mini__name">{r.nombre}</div>
          <p className="tiny muted">
            {totalEjercicios(r)} ejercicios · {totalSeries(r)} series
          </p>
          <div className="routine-mini__foot">
            <span className="tiny muted">{r.descripcion || 'Tu plan de entrenamiento'}</span>
            <button
              type="button"
              className="routine-mini__go"
              disabled={!r.ejercicios?.length}
              onClick={() => iniciar(r, minimaParam)}
              aria-label={`Empezar ${r.nombre}`}
            >
              <IconPlay width={16} height={16} />
            </button>
          </div>
          <Origen tidb={['rutinas', 'rutina_ejercicios', 'ejercicios']} />
        </Card>
      );
    };

    return (
      <AppLayout>
        <div className="page-header__top">
          <Logo size={26} />
          <span className="pill">Entrenar</span>
        </div>
        <header className="page-header">
          <Eyebrow>ENTRENAR</Eyebrow>
          <h1 className="h1">¿QUÉ TOCA HOY?</h1>
          <p className="muted">Tu plan se adapta a cómo viene tu semana.</p>
        </header>

        {semana.length > 0 && (
          <Card className="week-card week-card--compact">
            <div className="row-between">
              <span className="eyebrow">TU SEMANA</span>
              <span className="pill pill--soft">{diaHoy?.es_entreno ? 'DÍA DE ENTRENO' : 'DÍA LIBRE'}</span>
            </div>
            <WeekSchedule days={semana} compact className="mt-12" />
          </Card>
        )}

        {recomendada && (
          <Card className="today-routine">
            <span className="eyebrow">RECOMENDADO PARA HOY</span>
            <h2 className="today-routine__name">{recomendada.nombre}</h2>
            <p className="muted">
              {totalEjercicios(recomendada)} ejercicios · {totalSeries(recomendada)} series ·{' '}
              {diaHoy?.es_entreno ? 'según tu plan' : 'puedes adelantar'}
            </p>
            <div className="btn-row mt-12">
              <Button
                disabled={!recomendada.ejercicios?.length}
                onClick={() => iniciar(recomendada, minimaParam)}
              >
                <IconPlay width={16} height={16} /> EMPEZAR
              </Button>
              <Button variant="secondary" onClick={() => iniciar(recomendada, true)} disabled={!recomendada.ejercicios?.length}>
                SESIÓN DE 10 MIN
              </Button>
            </div>
            <Origen tidb={['rutinas', 'rutina_ejercicios', 'ejercicios']} />
          </Card>
        )}

        {error && (
          <div className="empty mb-12">
            <p>{error}</p>
            <Button className="mt-16" size="sm" variant="secondary" onClick={cargar}>
              REINTENTAR
            </Button>
          </div>
        )}

        {predeterminadas.length > 0 && (
          <>
            <div className="section-label">
              <span>TUS RUTINAS EVO</span>
              <span>{predeterminadas.length}</span>
            </div>
            <div className="routine-grid">{predeterminadas.map(tarjetaRutina)}</div>
          </>
        )}

        <div className="section-label">
          <span>MIS RUTINAS</span>
          <span>{propias.length}</span>
        </div>
        {propias.length ? (
          <div className="routine-grid">{propias.map(tarjetaRutina)}</div>
        ) : (
          <p className="muted mb-12">Todavía no creaste una rutina. Puedes hacerla aquí abajo.</p>
        )}

        <div className="btn-row mb-12">
          <Button variant="secondary" onClick={abrirCrearRutina}>
            <IconPlus width={16} height={16} /> CREAR RUTINA
          </Button>
          <Button variant="ghost" onClick={() => navigate('/tecnica')}>
            VER CÓMO SE HACE
          </Button>
        </div>

        <Sheet open={sheetCrear} onClose={() => setSheetCrear(false)} title="Crear rutina">
          <form onSubmit={guardarNuevaRutina}>
            <Field label="NOMBRE DE LA RUTINA">
              <Input
                value={nuevaRutina.nombre}
                onChange={(e) => setNuevaRutina({ ...nuevaRutina, nombre: e.target.value })}
                placeholder="Ej. Torso C"
                required
              />
            </Field>
            <Field label="DESCRIPCIÓN">
              <Input
                value={nuevaRutina.descripcion}
                onChange={(e) => setNuevaRutina({ ...nuevaRutina, descripcion: e.target.value })}
                placeholder="Ej. Fuerza y definición"
              />
            </Field>

            <div className="section-label">
              <span>EJERCICIOS</span>
              <span>{ejerciciosNuevos.length}</span>
            </div>
            <div className="search mb-12">
              <IconSearch />
              <input
                className="input"
                placeholder="Buscar ejercicio"
                value={busquedaEjercicio}
                onChange={(e) => setBusquedaEjercicio(e.target.value)}
              />
            </div>
            <div className="card card--tight picker-list mb-12">
              {filtradas.slice(0, 40).map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className="exercise-row exercise-row--button"
                  onClick={() => agregarEjercicioNuevo(e)}
                >
                  <div>
                    <div className="exercise-row__name">{e.nombre}</div>
                    <div className="tiny mt-8 muted" style={{}}>
                      {e.grupo_muscular} · {e.equipo}
                    </div>
                  </div>
                  <IconPlus width={16} height={16} />
                </button>
              ))}
              {!filtradas.length && <p className="muted center">No encontramos ejercicios.</p>}
            </div>

            {ejerciciosNuevos.length > 0 && (
              <Card className="card--tight mb-12">
                {ejerciciosNuevos.map((e, idx) => (
                  <div key={`${e.ejercicio_id}-${idx}`} className="new-set-row">
                    <div className="grow">
                      <div className="exercise-row__name">{e.nombre}</div>
                      <div className="tiny mt-8 muted" style={{}}>
                        {e.grupo_muscular} · {e.equipo}
                      </div>
                    </div>
                    <input
                      className="set-input"
                      type="number"
                      min="1"
                      value={e.series_objetivo}
                      onChange={(ev) => actualizarEjercicioNuevo(idx, 'series_objetivo', ev.target.value)}
                      aria-label={`Series de ${e.nombre}`}
                    />
                    <input
                      className="set-input"
                      type="number"
                      min="1"
                      value={e.reps_objetivo}
                      onChange={(ev) => actualizarEjercicioNuevo(idx, 'reps_objetivo', ev.target.value)}
                      aria-label={`Repeticiones de ${e.nombre}`}
                    />
                    <input
                      className="set-input"
                      type="number"
                      min="0"
                      value={e.peso_inicial}
                      onChange={(ev) => actualizarEjercicioNuevo(idx, 'peso_inicial', ev.target.value)}
                      aria-label={`Peso de ${e.nombre}`}
                    />
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() =>
                        setEjerciciosNuevos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Quitar ${e.nombre}`}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </Card>
            )}

            <Button type="submit" disabled={guardandoRutina}>
              {guardandoRutina ? 'GUARDANDO…' : 'GUARDAR Y EMPEZAR'}
            </Button>
          </form>
        </Sheet>
      </AppLayout>
    );
  }

  return (
    <AppLayout nav={false}>
      <header className="page-header">
        <div className="session-top">
          <Eyebrow>SESIÓN ACTIVA · {minima ? 'MÍNIMA' : 'COMPLETA'}</Eyebrow>
          <div className="row gap-8">
            {!online && (
              <span className="offline-pill">
                <IconWifiOff width={13} height={13} /> Modo sin conexión · Guardado local
              </span>
            )}
            <button
              type="button"
              className="btn btn--text btn--sm"
              onClick={() => setConfirmarSalida(true)}
            >
              SALIR
            </button>
          </div>
        </div>
        <h1 className="h1" style={{ marginBottom: 6 }}>
          {rutina.nombre}
        </h1>
        <div className="session-meta">
          {cronometro(segundos)} MIN · {Math.min(ejerciciosConSeries, visibles.length)} DE {visibles.length} EJERCICIOS
        </div>
        <div className="mt-12">
          <ProgressBar value={totalSeriesSesion ? (completadas / totalSeriesSesion) * 100 : 0} />
        </div>
        <p className="tiny mt-8 muted" style={{}}>
          {completadas} de {totalSeriesSesion} series completadas ·{' '}
          {numero(visibles.reduce((a, e) => a + e.series.length, 0))} planificadas
        </p>
      </header>

      {visibles.map((ejercicio, exIdx) => {
        const hechas = ejercicio.series.filter((s) => s.completada).length;
        return (
          <Card key={`${ejercicio.ejercicio_id}-${exIdx}`}>
            <div className="exercise-head">
              <div>
                <h3>{ejercicio.nombre}</h3>
                <p className="muted">
                  {ejercicio.grupo_muscular} · {ejercicio.equipo}
                </p>
              </div>
              <span className="pill">{exIdx + 1}</span>
            </div>
            <div className="series-head">
              <span>SERIE</span>
              <span>KG</span>
              <span>REPS</span>
              <span>RPE</span>
              <span>TIPO</span>
              <span />
            </div>
            {ejercicio.series.map((serie, setIdx) => (
              <div key={setIdx} className={`set-row ${serie.completada ? 'set-row--done' : ''}`}>
                <span className="set-row__idx">{String(setIdx + 1).padStart(2, '0')}</span>
                <input
                  className="set-input"
                  type="number"
                  inputMode="decimal"
                  value={serie.peso_kg}
                  onChange={(e) => actualizarSerie(exIdx, setIdx, 'peso_kg', e.target.value)}
                  aria-label={`Peso serie ${setIdx + 1}`}
                />
                <input
                  className="set-input"
                  type="number"
                  inputMode="numeric"
                  value={serie.reps}
                  onChange={(e) => actualizarSerie(exIdx, setIdx, 'reps', e.target.value)}
                  aria-label={`Repeticiones serie ${setIdx + 1}`}
                />
                <input
                  className="set-input"
                  type="number"
                  inputMode="numeric"
                  value={serie.rpe}
                  onChange={(e) => actualizarSerie(exIdx, setIdx, 'rpe', e.target.value)}
                  aria-label={`RPE serie ${setIdx + 1}`}
                />
                <select
                  className="set-input"
                  value={serie.tipo}
                  onChange={(e) => actualizarSerie(exIdx, setIdx, 'tipo', e.target.value)}
                  aria-label={`Tipo serie ${setIdx + 1}`}
                >
                  <option>Normal</option>
                  <option>Dropset</option>
                </select>
                <button
                  type="button"
                  className={`set-check ${serie.completada ? 'set-check--done' : ''}`}
                  onClick={() => alternarCompletada(exIdx, setIdx)}
                  aria-label={`Completar serie ${setIdx + 1}`}
                >
                  <IconCheck width={16} height={16} />
                </button>
              </div>
            ))}
            <p className="complete-note">
              ✓ {hechas} de {ejercicio.series.length} series completadas
            </p>
            <Origen tidb={['rutina_ejercicios', 'ejercicios']} mongo={['workout_logs']} />
          </Card>
        );
      })}

      <Card className="rest-timer">
        <div>
          <div className="tiny upper" style={{ color: 'var(--accent-text)', letterSpacing: 1 }}>
            DESCANSO
          </div>
          <div className="rest-timer__value">{cronometro(descanso)}</div>
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            if (descanso <= 0) setDescanso(90);
            setDescansoActivo(!descansoActivo);
          }}
        >
          {descansoActivo && descanso > 0 ? (
            <>
              <IconPause width={14} height={14} /> PAUSAR
            </>
          ) : (
            <>
              <IconPlay width={14} height={14} /> REANUDAR
            </>
          )}
        </Button>
      </Card>

      <Card>
        <div className="card-title">NOTAS DE SESIÓN</div>
        <textarea
          className="input mt-8"
          placeholder="¿Cómo te sentiste hoy? (opcional)"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
        />
        <div className="settings-row" style={{ paddingBottom: 0, borderBottom: 'none' }}>
          <div>
            <div className="settings-row__title">SESIÓN MÍNIMA</div>
            <div className="settings-row__sub">Reducir a lo esencial · 10 min</div>
          </div>
          <Toggle checked={minima} onChange={cambiarMinima} label="Sesión mínima" />
        </div>
        <Origen tidb={['rutinas']} mongo={['workout_logs']} />
      </Card>

      <div className="session-finish">
        <Button size="lg" onClick={finalizar} disabled={enviando}>
          {enviando ? 'GUARDANDO…' : 'TERMINAR RUTINA'}
        </Button>
      </div>
      <p className="account-note">
        <IconClock width={12} height={12} style={{ verticalAlign: '-2px' }} /> Tu sesión se guarda primero en
        el dispositivo y se sincroniza cuando hay conexión.
      </p>

      <Sheet open={confirmarSalida} onClose={() => setConfirmarSalida(false)} title="Salir de la rutina">
        <p className="muted">Si sales ahora, la sesión actual se perderá. Tu rutina no se modificará.</p>
        <div className="row gap-8 mt-12">
          <Button variant="secondary" onClick={() => setConfirmarSalida(false)}>
            SEGUIR ENTRENANDO
          </Button>
          <Button onClick={descartarSesion}>SALIR Y DESCARTAR</Button>
        </div>
      </Sheet>
    </AppLayout>
  );
}
