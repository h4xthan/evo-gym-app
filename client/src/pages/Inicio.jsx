import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import { Button, Card, Eyebrow, ProgressBar } from '../components/ui.jsx';
import { IconChevron, IconMessage } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { fechaLarga, numero, primerNombre, saludo } from '../lib/format.js';
import { useUi } from '../context/UiContext.jsx';

export default function Inicio() {
  const navigate = useNavigate();
  const { servicioCaido } = useUi();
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

  const { usuario, racha, entrenamiento_hoy: entrenamiento, companero, mensaje_riesgo, mostrar_regreso } = data;
  const meta = racha?.meta_semanal || usuario?.meta_semanal || 3;
  const sesiones = racha?.sesiones_semana || 0;
  const titulo = racha?.titulo || 'Iniciado';
  const siguiente = racha?.siguiente_titulo;
  const progresoIdentidad = racha?.siguiente_meta_semanas
    ? Math.min(100, (racha.racha_actual / racha.siguiente_meta_semanas) * 100)
    : 100;

  return (
    <AppLayout>
      <div className="page-header__top">
        <Logo size={26} />
        <span className="pill pill--green">{sesiones}/{meta}</span>
      </div>

      <header className="page-header" style={{ marginBottom: 14 }}>
        <p className="eyebrow">{saludo()}, {primerNombre(usuario?.nombre)}</p>
        <h1 className="h1" style={{ fontSize: 30 }}>SIGUE SUMANDO</h1>
      </header>

      <Card className="card--tight">
        <div className="row between">
          <span className="card-title">RACHA</span>
          <span className="pill">{racha?.en_pausa ? 'En pausa' : 'Activa'}</span>
        </div>
        <div className="streak-big mt-8">
          <span className="streak-big__num">{String(racha?.racha_actual || 0).padStart(2, '0')}</span>
          <span className="streak-big__label">SEMANAS</span>
        </div>
        <ProgressBar value={(sesiones / meta) * 100} label="Meta semanal" />
        <p className="tiny mt-8 muted">{racha?.gracia_disponible ? '1 día de gracia disponible.' : 'Gracia usada esta semana.'}</p>
        <Origen tidb={['rachas']} mongo={['eventos_comportamiento']} />
      </Card>

      <Card className="card--tight">
        <span className="card-title">IDENTIDAD</span>
        <h2 className="h2 mt-8" style={{ color: 'var(--accent-text)' }}>{titulo}</h2>
        <p className="muted mt-8">{siguiente ? `${racha?.sesiones_para_siguiente || 0} sesiones para ${siguiente}.` : 'Ya eres EVO.'}</p>
        <div className="mt-12"><ProgressBar value={progresoIdentidad} /></div>
        <Origen tidb={['titulos', 'hitos']} />
      </Card>

      <Card className="card--tight">
        <div className="row between" style={{ alignItems: 'flex-start', gap: 12 }}>
          <div>
            <span className="card-title">HOY</span>
            <h2 className="h2 mt-8">{entrenamiento?.nombre || 'Tu sesión'}</h2>
            <p className="muted mt-8">{entrenamiento ? `${entrenamiento.total_ejercicios} ejercicios · ${entrenamiento.total_series} series` : 'Crea una rutina para empezar.'}</p>
          </div>
          <Button size="sm" disabled={!entrenamiento} onClick={() => navigate(`/entrenar?rutina=${entrenamiento?.id || ''}`)}>EMPEZAR</Button>
        </div>
        {entrenamiento && <button type="button" className="btn btn--text mt-12" onClick={() => navigate(`/entrenar?rutina=${entrenamiento.id}&minima=1`)}>Sesión de 10 min</button>}
        <Origen tidb={['rutinas', 'rutina_ejercicios', 'ejercicios']} mongo={['workout_logs']} />
      </Card>

      <Card className="card--tight">
        <div className="row between">
          <span className="card-title">NUTRICIÓN</span>
          <span className="pill">Ejemplo</span>
        </div>
        <div className="nutrition mt-8">
          <div className="nutrition__value">1,840 <span className="small muted">/ 2,200 kcal</span></div>
          <ProgressBar value={84} tone="soft" />
        </div>
      </Card>

      {mensaje_riesgo && (
        <Card className="card--ink">
          <div className="row between">
            <Eyebrow>UN PEQUEÑO PASO ES SUFICIENTE</Eyebrow>
            <span className="pill pill--green">{data?.riesgo?.nivel || 'medio'}</span>
          </div>
          <p className="mt-8" style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>
            {mensaje_riesgo}
          </p>
          {mostrar_regreso ? (
            <Button className="mt-12" size="sm" onClick={() => navigate('/regreso')}>
              VER VUELTA SUAVE
            </Button>
          ) : (
            <Button
              className="mt-12"
              size="sm"
              variant="secondary"
              onClick={() => navigate('/entrenar?minima=1')}
            >
              SESIÓN DE 10 MIN
            </Button>
          )}
          <Origen tidb={['riesgo_abandono', 'intervenciones']} mongo={['eventos_comportamiento']} />
        </Card>
      )}

      {companero && (
        <Card className="card--highlight">
          <div className="row between">
            <div className="row">
              <span className="avatar" style={{ width: 40, height: 40, fontSize: 15, background: 'var(--on-accent)', color: 'var(--accent)' }}>{primerNombre(companero.nombre)[0]}</span>
              <div>
                <div className="card-title" style={{ color: 'var(--on-accent)' }}>{primerNombre(companero.nombre).toUpperCase()}</div>
                <div className="tiny mt-8" style={{ color: 'color-mix(in srgb, var(--on-accent) 72%, transparent)' }}>
                  {companero.consentimiento ? (companero.entreno_hoy ? 'Ya entrenó hoy' : 'Un mensaje suma') : 'Tu compañero EVO'}
                </div>
              </div>
            </div>
            <button type="button" className="icon-btn" style={{ background: 'var(--on-accent)', color: 'var(--accent)' }} onClick={() => navigate('/companero')} aria-label="Ir a compañero">
              <IconMessage />
            </button>
          </div>
          <Origen tidb={['parejas_responsabilidad', 'rachas']} mongo={['mensajes_companeros', 'feed_actividad']} />
        </Card>
      )}

      <button type="button" className="link-row card" onClick={() => navigate('/entrenar?minima=1')} style={{ textAlign: 'left' }}>
        <div>
          <div className="card-title">¿POCO TIEMPO?</div>
          <div className="muted mt-8">Sesión corta de 10 min.</div>
        </div>
        <span className="arrow"><IconChevron /></span>
      </button>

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

      <p className="account-note">
        {racha?.racha_maxima ? `Tu mejor racha: ${racha.racha_maxima} semanas · ` : ''}
        {numero(racha?.semanas_cumplidas)} semanas cumplidas en total
      </p>
    </AppLayout>
  );
}
