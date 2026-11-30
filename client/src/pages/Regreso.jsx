import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Origen from '../components/Origen.jsx';
import Sheet from '../components/Sheet.jsx';
import { Button, Card, Eyebrow } from '../components/ui.jsx';
import { IconShield } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { useUi } from '../context/UiContext.jsx';

export default function Regreso() {
  const navigate = useNavigate();
  const { mostrarAviso } = useUi();
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(false);
  const [meta, setMeta] = useState(3);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError('');
    try {
      const res = await api.get('/api/riesgo/regreso');
      setData(res);
      setMeta(res.racha?.meta_semanal || 3);
      localStorage.setItem('evo-plan-regreso', JSON.stringify(res.plan || {}));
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

  async function aceptar() {
    setGuardando(true);
    try {
      await api.post('/api/riesgo/regreso/aceptar', {});
      mostrarAviso('Tu racha queda en pausa, sin penalización.', 'success');
      navigate('/entrenar?regreso=1');
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setGuardando(false);
    }
  }

  async function ajustar() {
    setGuardando(true);
    try {
      await api.post('/api/riesgo/regreso/ajustar', { meta_semanal: meta });
      setSheet(false);
      mostrarAviso('Ajustamos tu meta semanal. A tu ritmo.', 'success');
      cargar();
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setGuardando(false);
    }
  }

  if (cargando && !data) {
    return (
      <AppLayout>
        <div className="skeleton" />
        <div className="skeleton" />
      </AppLayout>
    );
  }

  if (!data) {
    return (
      <AppLayout>
        <div className="empty">
          <p>{error || 'No pudimos cargar tu plan de regreso.'}</p>
          <Button className="mt-16" size="sm" variant="secondary" onClick={cargar}>
            REINTENTAR
          </Button>
        </div>
      </AppLayout>
    );
  }

  const plan = data.plan || { ejercicios: [] };

  return (
    <AppLayout>
      <div className="page-header__top">
        <Eyebrow>08 / REGRESO SIN PRESIÓN</Eyebrow>
        <span className="pill pill--green">{data.nivel || 'bajo'}</span>
      </div>
      <header className="page-header">
        <h1 className="h1">A TU RITMO</h1>
        <p className="muted">No necesitas recuperar todos los días. Solo el de hoy.</p>
      </header>

      <Card className="card--highlight">
        <div className="row between">
          <div className="celebrate__star" style={{ marginTop: 0, width: 42, height: 42 }}>
            <IconShield width={22} height={22} />
          </div>
          <span className="pill pill--on-dark">Sin culpa</span>
        </div>
        <h2 className="h2 mt-12">ESTA SEMANA FUE PESADA…</h2>
        <p className="mt-8" style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>
          ¿Hacemos algo corto? Retomar con calma también es avanzar.
        </p>
        <Origen tidb={['riesgo_abandono', 'intervenciones']} mongo={['eventos_comportamiento']} />
      </Card>

      <Card>
        <Eyebrow>VUELTA SUAVE · 65% DE TU CARGA HABITUAL</Eyebrow>
        <p className="tiny mt-8" style={{ color: '#8d8d8d' }}>
          Sesión estimada: {plan.duracion_estimada || 10} minutos
        </p>
        <div className="mt-8">
          {plan.ejercicios?.map((e) => (
            <div className="rescue-row" key={e.ejercicio_id}>
              <div>
                <div className="rescue-row__name">{e.nombre}</div>
                <div className="rescue-row__meta">{e.grupo_muscular}</div>
              </div>
              <span className="pill pill--green">
                {e.series_objetivo} × {e.reps_objetivo} · {e.peso_sugerido} kg
              </span>
            </div>
          ))}
          {plan.ejercicios?.length === 0 && (
            <p className="muted">No encontramos una rutina para reducir. Podemos crear una juntos.</p>
          )}
        </div>
        <Origen tidb={['rutinas', 'rutina_ejercicios', 'ejercicios']} mongo={['workout_logs']} />
      </Card>

      <Card>
        <div className="row between">
          <span className="card-title">TU RACHA ESTÁ EN PAUSA</span>
          <span className="pill">{data.racha?.en_pausa ? 'En pausa' : 'Protegida'}</span>
        </div>
        <p className="muted mt-8">No pierdes tus semanas de constancia. Al volver, seguimos desde donde estabas.</p>
        <div className="streak-big mt-12">
          <span className="streak-big__num">{String(data.racha?.racha_actual || 0).padStart(2, '0')}</span>
          <span className="streak-big__label">SEMANAS</span>
        </div>
        <Origen tidb={['rachas']} />
      </Card>

      <Card className="card--ink">
        <div className="card-title">UN PEQUEÑO PASO ES SUFICIENTE</div>
        <p className="muted mt-8">
          {data.factores?.[0]
            ? `Detectamos que ${data.factores[0].detalle.toLowerCase()}. Por eso te proponemos algo corto.`
            : 'Con 10 minutos ya estás sosteniendo el hábito.'}
        </p>
        <Origen tidb={['riesgo_abandono']} />
      </Card>

      <Button size="lg" onClick={aceptar} disabled={guardando}>
        {guardando ? 'PREPARANDO…' : 'SESIÓN DE 10 MIN'}
      </Button>
      <div className="mt-12">
        <Button variant="secondary" onClick={() => setSheet(true)}>
          AJUSTAR MI PLAN
        </Button>
      </div>

      <p className="account-note">
        Si necesitas más descanso, también está bien. La racha puede esperar.
      </p>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Ajustar mi plan">
        <p className="muted mb-12">
          Podemos bajar la meta semanal. La constancia se construye a tu ritmo.
        </p>
        <Card>
          <div className="counter">
            <button type="button" className="counter__btn" onClick={() => setMeta(Math.max(1, meta - 1))}>
              −
            </button>
            <div className="center">
              <div className="counter__value">{String(meta).padStart(2, '0')}</div>
              <div className="tiny upper" style={{ color: '#999' }}>
                sesiones / semana
              </div>
            </div>
            <button type="button" className="counter__btn" onClick={() => setMeta(Math.min(7, meta + 1))}>
              +
            </button>
          </div>
        </Card>
        <Button onClick={ajustar} disabled={guardando}>
          GUARDAR AJUSTE
        </Button>
      </Sheet>
    </AppLayout>
  );
}
