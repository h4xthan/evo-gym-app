import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Origen from '../components/Origen.jsx';
import { Button, Card, Eyebrow } from '../components/ui.jsx';
import { IconCheck, IconStar, IconWifiOff } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { obtenerResumenLocal, sincronizarPendientes } from '../lib/offline.js';
import { numero } from '../lib/format.js';
import { useUi } from '../context/UiContext.jsx';

export default function Resumen() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { mostrarAviso } = useUi();
  const [data, setData] = useState(null);
  const [local, setLocal] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);

  async function cargar() {
    setCargando(true);
    const guardado = await obtenerResumenLocal(id).catch(() => null);
    setLocal(guardado);
    try {
      const res = await api.get(`/api/sesiones/${id}/resumen`);
      setData({
        ...res,
        records: res.records?.length ? res.records : guardado?.records || [],
      });
    } catch {
      setData(guardado);
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function sincronizar() {
    setSincronizando(true);
    const n = await sincronizarPendientes();
    setSincronizando(false);
    if (n > 0) {
      mostrarAviso('Sesión sincronizada con EVO.', 'success');
      cargar();
    } else {
      mostrarAviso('Seguimos sin conexión. La sesión está segura en tu dispositivo.', 'info');
    }
  }

  if (cargando) {
    return (
      <AppLayout>
        <div className="skeleton" />
        <div className="skeleton" />
      </AppLayout>
    );
  }

  if (!data?.resumen) {
    return (
      <AppLayout>
        <div className="empty">
          <p>No encontramos el resumen de esta sesión.</p>
          <Button className="mt-16" size="sm" onClick={() => navigate('/inicio')}>
            VOLVER AL INICIO
          </Button>
        </div>
      </AppLayout>
    );
  }

  const { resumen, racha, records = [], identidad } = data;
  const pendiente =
    data.pendiente === undefined ? params.get('pendiente') === '1' : data.pendiente;
  const meta = racha?.meta_semanal || 3;
  const sesionesSemana = racha?.sesiones_semana ?? 0;

  return (
    <AppLayout>
      <Eyebrow>06 / SESIÓN COMPLETADA</Eyebrow>
      <div className="celebrate mt-8">
        <h1 className="h1 h1--xl" style={{ marginTop: 4 }}>
          ¡LO HICISTE!
        </h1>
        <p className="muted">Cada sesión suma a la persona que quieres ser.</p>
        <div className="celebrate__star">
          <IconCheck width={26} height={26} />
        </div>
      </div>

      {pendiente && (
        <div className="system-banner system-banner--offline">
          <span className="system-banner__icon">
            <IconWifiOff width={12} height={12} />
          </span>
          <span>
            Sesión guardada en el dispositivo. Se sincronizará automáticamente al volver la
            conexión.
            <button type="button" className="btn btn--text mt-8" onClick={sincronizar} disabled={sincronizando}>
              {sincronizando ? 'Sincronizando…' : 'Sincronizar ahora'}
            </button>
          </span>
        </div>
      )}

      <Card>
        <div className="row between">
          <span className="card-title">RESUMEN DE HOY</span>
          <span className="pill">{resumen.modo === 'sesion_minima' ? 'Sesión mínima' : 'Completa'}</span>
        </div>
        <div className="grid-3 mt-12">
          <div className="result-stat">
            <div className="result-stat__value">{resumen.duracion_min}</div>
            <div className="result-stat__label">MINUTOS</div>
          </div>
          <div className="result-stat">
            <div className="result-stat__value">{numero(resumen.volumen_total)}</div>
            <div className="result-stat__label">KG DE VOLUMEN</div>
          </div>
          <div className="result-stat">
            <div className="result-stat__value">{resumen.porcentaje_series}%</div>
            <div className="result-stat__label">SERIES</div>
          </div>
        </div>
        <Origen tidb={['resumen_sesion']} mongo={['workout_logs']} />
      </Card>

      {records.length > 0 && (
        <Card>
          <div className="row between">
            <span className="card-title">¡NUEVOS RÉCORDS!</span>
            <span className="celebrate__star" style={{ width: 34, height: 34, marginTop: 0 }}>
              <IconStar width={18} height={18} />
            </span>
          </div>
          {records.map((r) => (
            <div className="pr-row" key={`${r.nombre}-${r.kg}`}>
              <span className="pr-row__name">{r.nombre}</span>
              <span className="pr-row__value">
                {r.kg} kg × {r.reps}
              </span>
            </div>
          ))}
          <Origen mongo={['workout_logs']} />
        </Card>
      )}

      <Card>
        <div className="row between">
          <span className="card-title">RACHA ACTUALIZADA</span>
          <span className="pill">Racha flexible</span>
        </div>
        <div className="streak-big mt-8">
          <span className="streak-big__num">{String(racha?.racha_actual || 0).padStart(2, '0')}</span>
          <span className="streak-big__label">SEMANAS</span>
        </div>
        <p className="muted mt-8">
          Meta semanal · {sesionesSemana} de {meta} sesiones
        </p>
        {data.hitos_nuevos?.length > 0 && (
          <p className="tiny mt-8" style={{ color: 'var(--evo-green)' }}>
            Nuevo hito: {data.hitos_nuevos.join(', ')}
          </p>
        )}
        <Origen tidb={['rachas', 'hitos']} mongo={['feed_actividad']} />
      </Card>

      <Card className="card--highlight">
        <p className="identity-message">
          YA ERES ALGUIEN QUE ENTRENA {meta} VECES POR SEMANA.
        </p>
        <p className="tiny" style={{ color: 'rgba(0,0,0,.7)', letterSpacing: 0.6 }}>
          TU IDENTIDAD: {(identidad || 'Una persona constante').toUpperCase()} · META {meta} SESIONES POR SEMANA
        </p>
        <p className="small mt-8" style={{ color: 'rgba(0,0,0,.68)' }}>
          {racha?.siguiente_titulo
            ? `${racha.sesiones_para_siguiente} sesiones para tu próximo título: ${racha.siguiente_titulo}.`
            : 'Sostén tu ritmo. Ya eres EVO.'}
        </p>
      </Card>

      <Button size="lg" onClick={() => navigate('/inicio')}>
        VOLVER AL INICIO
      </Button>
    </AppLayout>
  );
}
