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
        <span className="tiny" style={{ color: '#7f7f7f' }}>
          {fechaLarga()}
        </span>
      </div>

      <header className="page-header">
        <Eyebrow>
          {saludo()}, {primerNombre(usuario?.nombre)}
        </Eyebrow>
        <h1 className="h1">SIGUE SUMANDO</h1>
        <p className="muted">La constancia se construye a tu ritmo.</p>
      </header>

      <Card>
        <div className="row between">
          <Eyebrow>RACHA FLEXIBLE</Eyebrow>
          <span className="pill">{racha?.en_pausa ? 'En pausa' : 'Activa'}</span>
        </div>
        <div className="streak-big mt-8">
          <span className="streak-big__num">{String(racha?.racha_actual || 0).padStart(2, '0')}</span>
          <span className="streak-big__label">SEMANAS</span>
        </div>
        <div className="small mb-8" style={{ color: '#b9b9b9' }}>
          Meta semanal · {sesiones} de {meta} sesiones
        </div>
        <ProgressBar value={(sesiones / meta) * 100} />
        <p className="tiny mt-8" style={{ color: '#8f8f8f' }}>
          {racha?.gracia_disponible
            ? '1 día de gracia disponible esta semana'
            : 'Día de gracia usado · cada paso cuenta igual'}
        </p>
        <Origen tidb={['rachas']} mongo={['eventos_comportamiento']} />
      </Card>

      <Card>
        <Eyebrow>IDENTIDAD</Eyebrow>
        <h2 className="h2 mt-8" style={{ color: 'var(--evo-green)' }}>
          {titulo}
        </h2>
        <p className="tiny mt-8" style={{ color: '#8f8f8f', letterSpacing: 0.6 }}>
          TU IDENTIDAD: {(usuario?.identidad || 'Una persona constante').toUpperCase()}
        </p>
        <p className="muted mt-8">
          {siguiente
            ? `${racha?.sesiones_para_siguiente || 0} sesiones para tu próximo título · ${siguiente}`
            : 'Ya eres EVO. Sostén tu ritmo.'}
        </p>
        <div className="mt-12">
          <ProgressBar value={progresoIdentidad} />
        </div>
        <Origen tidb={['titulos', 'hitos']} />
      </Card>

      <Card>
        <Eyebrow>ENTRENAMIENTO DE HOY</Eyebrow>
        <div className="row between mt-8">
          <h2 className="h2">{entrenamiento?.nombre || 'Tu sesión'}</h2>
          <Button
            size="sm"
            disabled={!entrenamiento}
            onClick={() => navigate(`/entrenar?rutina=${entrenamiento?.id || ''}`)}
          >
            ENTRENAR
          </Button>
        </div>
        <p className="muted mt-8">
          {entrenamiento
            ? `${entrenamiento.total_ejercicios} ejercicios · ${entrenamiento.total_series} series`
            : 'Sin rutina todavía. Crea una en Rutinas.'}
        </p>
        {entrenamiento && (
          <button
            type="button"
            className="btn btn--text mt-12"
            onClick={() => navigate(`/entrenar?rutina=${entrenamiento.id}&minima=1`)}
          >
            o sesión mínima de 10 min
          </button>
        )}
        <Origen tidb={['rutinas', 'rutina_ejercicios', 'ejercicios']} mongo={['workout_logs']} />
      </Card>

      <Card>
        <div className="row between">
          <span className="card-title">NUTRICIÓN HOY</span>
          <span className="pill">EJEMPLO</span>
        </div>
        <div className="nutrition mt-8">
          <div className="nutrition__value">
            1,840 <span className="small" style={{ color: '#8b8b8b', fontStyle: 'normal' }}>/ 2,200 kcal</span>
          </div>
          <ProgressBar value={84} tone="soft" />
          <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
            <span className="pill">148 g proteína</span>
            <span className="pill">C: 190 g</span>
            <span className="pill">G: 58 g</span>
          </div>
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
              <span className="avatar" style={{ width: 40, height: 40, fontSize: 15 }}>
                {primerNombre(companero.nombre)[0]}
              </span>
              <div>
                <div className="card-title" style={{ color: '#000' }}>
                  {companero.consentimiento
                    ? companero.entreno_hoy
                      ? `${primerNombre(companero.nombre).toUpperCase()} YA ENTRENÓ HOY ✓`
                      : `${primerNombre(companero.nombre).toUpperCase()} AÚN NO ENTRENA HOY`
                    : `${primerNombre(companero.nombre).toUpperCase()} ES TU COMPAÑERO`}
                </div>
                <div className="tiny mt-8" style={{ color: 'rgba(0,0,0,.62)' }}>
                  {companero.consentimiento
                    ? companero.entreno_hoy
                      ? 'Mándale un mensaje de ánimo'
                      : 'Un mensaje suma'
                    : 'Comparte su actividad cuando lo autorice'}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="icon-btn"
              style={{ background: '#000', color: 'var(--evo-green)' }}
              onClick={() => navigate('/companero')}
              aria-label="Ir a compañero"
            >
              <IconMessage />
            </button>
          </div>
          <Origen tidb={['parejas_responsabilidad', 'rachas']} mongo={['mensajes_companeros', 'feed_actividad']} />
        </Card>
      )}

      <div className="section-label">
        <span>¿POCO TIEMPO HOY?</span>
        <span>10 MIN</span>
      </div>
      <Card className="card--tight">
        <p className="small" style={{ color: '#c9c9c9' }}>
          Una sesión corta también cuenta. Reduce a lo esencial y mantén tu racha.
        </p>
        <button type="button" className="link-row" onClick={() => navigate('/entrenar?minima=1')}>
          <span>Empezar sesión mínima</span>
          <span className="arrow">
            <IconChevron />
          </span>
        </button>
        <Origen tidb={['rutina_ejercicios']} mongo={['workout_logs']} />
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

      <p className="account-note">
        {racha?.racha_maxima ? `Tu mejor racha: ${racha.racha_maxima} semanas · ` : ''}
        {numero(racha?.semanas_cumplidas)} semanas cumplidas en total
      </p>
    </AppLayout>
  );
}
