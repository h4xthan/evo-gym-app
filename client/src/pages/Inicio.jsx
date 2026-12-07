import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import { Button, Card, ProgressBar, StatTile, WeekSchedule } from '../components/ui.jsx';
import { IconChevron, IconMessage, IconPlay, IconShield } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { primerNombre, saludo } from '../lib/format.js';
import { useUi } from '../context/UiContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function volumenTexto(kg) {
  if (!kg) return '0';
  return kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`;
}

export default function Inicio() {
  const navigate = useNavigate();
  const { servicioCaido } = useUi();
  const { usuario: usuarioSesion } = useAuth();
  const [data, setData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-inicio') || 'null');
    } catch {
      return null;
    }
  });
  const [cargando, setCargando] = useState(!data);
  const [error, setError] = useState('');

  async function cargar() {
    setCargando(true);
    setError('');
    try {
      const res = await api.get('/api/inicio');
      setData(res);
      localStorage.setItem('evo-inicio', JSON.stringify(res));
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (cargando && !data) {
    return (
      <AppLayout>
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout>
        <div className="empty">
          <p>{error || 'No pudimos cargar tu inicio en este momento.'}</p>
          <p className="tiny mt-8">
            {servicioCaido ? 'Servicio temporalmente no disponible.' : 'Tus datos locales siguen a salvo.'}
          </p>
          <Button className="mt-16" variant="secondary" size="sm" onClick={cargar}>
            REINTENTAR
          </Button>
        </div>
      </AppLayout>
    );
  }

  const {
    usuario,
    racha,
    entrenamiento_hoy: entrenamiento,
    companero,
    mensaje_riesgo,
    mostrar_regreso,
    estadisticas = {},
    semana = [],
    plan,
  } = data;
  const nombre = primerNombre(usuario?.nombre || usuarioSesion?.nombre) || 'Alex';
  const meta = racha?.meta_semanal || usuario?.meta_semanal || 3;
  const sesiones = racha?.sesiones_semana || estadisticas.sesiones_semana || 0;
  const titulo = racha?.titulo || 'Iniciado';
  const siguiente = racha?.siguiente_titulo;
  const progresoIdentidad = racha?.siguiente_meta_semanas
    ? Math.min(100, (racha.racha_actual / racha.siguiente_meta_semanas) * 100)
    : 100;
  const diaHoy = semana.find((d) => d.es_hoy);

  return (
    <AppLayout>
      <div className="home-top">
        <Logo size={26} />
        <button
          type="button"
          className="avatar avatar--btn"
          aria-label="Tu perfil"
          onClick={() => navigate('/perfil')}
        >
          {nombre[0]}
        </button>
      </div>

      <header className="home-hero">
        <p className="eyebrow">{saludo()}, {nombre}</p>
        <h1 className="home-hero__title">SIGUE SUMANDO</h1>
        <p className="muted">Semana {Math.max(1, (racha?.racha_actual || 0) + 1)} · {plan?.nombre || 'Tu plan'}</p>
      </header>

      <div className="metric-grid">
        <StatTile value={String(racha?.racha_actual || 0).padStart(2, '0')} label="SEMANAS" hint="Racha" tone="accent" />
        <StatTile value={volumenTexto(estadisticas.volumen_kg)} label="VOLUMEN" hint="Últimas 4 sem." />
        <StatTile value={`${estadisticas.estimulo || 0}%`} label="ESTÍMULO" hint="Series cumplidas" />
      </div>
      <Origen tidb={['rachas', 'resumen_sesion']} mongo={['workout_logs']} />

      <Card className="week-card">
        <div className="row-between">
          <span className="eyebrow">TU SEMANA DE ENTRENO</span>
          <span className="pill pill--soft">{sesiones}/{meta}</span>
        </div>
        <WeekSchedule days={semana} compact className="mt-12" />
        <div className="week-card__today">
          <div>
            <span className="tiny muted">{diaHoy?.es_entreno ? 'HOY TOCA' : 'HOY'}</span>
            <div className="week-card__name">
              {diaHoy?.es_entreno ? entrenamiento?.nombre || 'Entreno' : 'Día de descanso'}
            </div>
            <span className="tiny muted">
              {diaHoy?.es_entreno
                ? `${entrenamiento?.total_ejercicios || 0} ejercicios · ${entrenamiento?.total_series || 0} series`
                : `${Math.max(0, meta - sesiones)} sesiones por delante`}
            </span>
          </div>
          <Button
            size="sm"
            disabled={!entrenamiento}
            onClick={() => navigate(`/entrenar?rutina=${entrenamiento?.id || ''}`)}
          >
            <IconPlay width={16} height={16} /> ENTRENAR
          </Button>
        </div>
        <ProgressBar value={(sesiones / Math.max(1, meta)) * 100} className="mt-12" label="Progreso semanal" />
        <p className="tiny mt-8 muted">
          {racha?.gracia_disponible ? '1 día de gracia disponible · flexible' : 'Gracia usada esta semana · flexible'}
        </p>
        <Origen tidb={['rutinas', 'rutina_ejercicios', 'rachas']} />
      </Card>

      {mensaje_riesgo && (
        <Card className="alert-soft">
          <div className="row-between">
            <span className="eyebrow">UN PEQUEÑO PASO ES SUFICIENTE</span>
            <span className="pill pill--warn">{data?.riesgo?.nivel || 'medio'}</span>
          </div>
          <p className="alert-soft__text mt-8">{mensaje_riesgo}</p>
          {mostrar_regreso ? (
            <Button className="mt-12" size="sm" onClick={() => navigate('/regreso')}>
              VER VUELTA SUAVE
            </Button>
          ) : (
            <Button className="mt-12" size="sm" variant="secondary" onClick={() => navigate('/entrenar?minima=1')}>
              SESIÓN DE 10 MIN
            </Button>
          )}
          <Origen tidb={['riesgo_abandono', 'intervenciones']} mongo={['eventos_comportamiento']} />
        </Card>
      )}

      <Card className="identity-card">
        <div className="row-between">
          <span className="eyebrow">TU IDENTIDAD</span>
          <span className="pill pill--soft">NIVEL {titulo.toUpperCase()}</span>
        </div>
        <h2 className="identity-card__title mt-8">{titulo.toUpperCase()}</h2>
        <p className="muted mt-8">
          {siguiente ? `${racha?.sesiones_para_siguiente || 0} sesiones para ${siguiente}.` : 'Ya eres EVO.'}
        </p>
        <ProgressBar value={progresoIdentidad} className="mt-12" />
        <Origen tidb={['titulos', 'hitos']} />
      </Card>

      <button type="button" className="quick-card" onClick={() => navigate('/tecnica')}>
        <span className="quick-card__icon"><IconShield width={20} height={20} /></span>
        <span className="quick-card__body">
          <span className="eyebrow">PRO · REVISA TU TÉCNICA</span>
          <span className="quick-card__title">Mejora tu forma de entrenar</span>
        </span>
        <span className="arrow"><IconChevron /></span>
      </button>

      {companero && (
        <Card className="buddy-card">
          <div className="row-between">
            <div className="row">
              <span className="avatar" style={{ width: 42, height: 42, fontSize: 16 }}>
                {primerNombre(companero.nombre)[0]}
              </span>
              <div>
                <div className="eyebrow">TU COMPAÑERO</div>
                <div className="buddy-card__name">{companero.nombre}</div>
                <div className="tiny muted">
                  {companero.consentimiento
                    ? companero.entreno_hoy
                      ? 'Ya entrenó hoy ✓'
                      : 'Mándale un mensaje de ánimo'
                    : 'Tu compañero EVO'}
                </div>
              </div>
            </div>
            <button type="button" className="icon-btn icon-btn--accent" onClick={() => navigate('/companero')} aria-label="Ir a compañero">
              <IconMessage />
            </button>
          </div>
          <Origen tidb={['parejas_responsabilidad', 'rachas']} mongo={['mensajes_companeros', 'feed_actividad']} />
        </Card>
      )}

      <button type="button" className="link-row card" onClick={() => navigate('/entrenar?minima=1')} style={{ textAlign: 'left' }}>
        <div>
          <div className="card-title">¿POCO TIEMPO?</div>
          <div className="muted mt-8">Una sesión corta de 10 min también cuenta.</div>
        </div>
        <span className="arrow"><IconChevron /></span>
      </button>

      <Card className="nutrition-card">
        <div className="row-between">
          <span className="eyebrow">NUTRICIÓN HOY</span>
          <span className="pill pill--soft">Ejemplo</span>
        </div>
        <div className="nutrition mt-8">
          <div className="nutrition__value">1,840 <span className="small muted">/ 2,200 kcal</span></div>
          <ProgressBar value={84} tone="soft" />
        </div>
      </Card>

      {data.feed?.length > 0 && (
        <>
          <div className="section-label">
            <span>ACTIVIDAD</span>
            <span>COMUNIDAD</span>
          </div>
          <Card className="card--tight">
            {data.feed.map((f) => (
              <div className="activity-row" key={`${f._id || f.fecha}-${f.texto}`}>
                <span className="dot" />
                <span>{f.texto}</span>
              </div>
            ))}
            <Origen mongo={['feed_actividad']} />
          </Card>
        </>
      )}
    </AppLayout>
  );
}
