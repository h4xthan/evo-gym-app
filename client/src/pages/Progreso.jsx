import { useEffect, useMemo, useState } from 'react';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import TecnicaHistorial from '../components/TecnicaHistorial.jsx';
import { Button, Card, Eyebrow } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { fechaCorta, numero } from '../lib/format.js';

const GRUPO_KEYS = {
  Pecho: 'pecho',
  Espalda: 'espalda',
  Pierna: 'pierna',
  Hombro: 'hombro',
  Brazo: 'brazo',
  Core: 'core',
};

function BodyFigure({ balance }) {
  const mapa = {};
  for (const b of balance || []) mapa[GRUPO_KEYS[b.grupo] || b.grupo] = b.porcentaje / 100;
  const color = (clave) => {
    const v = Math.min(1, (mapa[clave] || 0) * 2.4);
    return `rgba(175,250,1,${0.14 + v * 0.86})`;
  };
  return (
    <svg width="86" height="168" viewBox="0 0 86 168" aria-label="Balance muscular">
      <circle cx="43" cy="16" r="12" fill="var(--surface-2)" />
      <rect x="33" y="30" width="20" height="6" rx="3" fill={color('hombro')} />
      <rect x="26" y="38" width="34" height="34" rx="9" fill="var(--surface-2)" />
      <rect x="34" y="42" width="18" height="13" rx="5" fill={color('pecho')} />
      <rect x="35" y="58" width="16" height="14" rx="5" fill={color('core')} />
      <rect x="12" y="40" width="11" height="34" rx="5" fill={color('brazo')} />
      <rect x="63" y="40" width="11" height="34" rx="5" fill={color('brazo')} />
      <rect x="15" y="76" width="9" height="30" rx="4" fill="var(--surface-2)" />
      <rect x="62" y="76" width="9" height="30" rx="4" fill="var(--surface-2)" />
      <rect x="30" y="74" width="11" height="42" rx="5" fill={color('pierna')} />
      <rect x="45" y="74" width="11" height="42" rx="5" fill={color('pierna')} />
      <rect x="30" y="118" width="11" height="42" rx="5" fill={color('pierna')} />
      <rect x="45" y="118" width="11" height="42" rx="5" fill={color('pierna')} />
      <rect x="27" y="158" width="16" height="6" rx="3" fill="var(--surface-2)" />
      <rect x="43" y="158" width="16" height="6" rx="3" fill="var(--surface-2)" />
    </svg>
  );
}

function LineChart({ puntos }) {
  if (!puntos?.length) return null;
  const width = 320;
  const height = 118;
  const pad = 12;
  const valores = puntos.map((p) => p.kg);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = Math.max(1, max - min);
  const coords = puntos.map((p, i) => {
    const x = pad + (i * (width - pad * 2)) / Math.max(1, puntos.length - 1);
    const y = height - pad - ((p.kg - min) / rango) * (height - pad * 2);
    return { x, y, ...p };
  });
  const points = coords.map((c) => `${c.x},${c.y}`).join(' ');
  return (
    <svg className="line-chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      {[0, 1, 2, 3].map((i) => (
        <line
          key={i}
          x1={0}
          x2={width}
          y1={pad + (i * (height - pad * 2)) / 3}
          y2={pad + (i * (height - pad * 2)) / 3}
          stroke="var(--border)"
          strokeWidth="1"
        />
      ))}
      <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
      {coords.map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r="3.5" fill="var(--accent)" />
      ))}
    </svg>
  );
}

export default function Progreso() {
  const [data, setData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-progreso') || 'null');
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
      const res = await api.get('/api/progreso');
      setData(res);
      localStorage.setItem('evo-progreso', JSON.stringify(res));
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

  const semanas = data?.volumen?.semanas || [];
  const maxVolumen = useMemo(
    () => Math.max(1, ...semanas.map((s) => s.volumen)),
    [semanas],
  );
  const balance = data?.balance_muscular || [];
  const mayorBalance = Math.max(1, ...balance.map((b) => b.porcentaje));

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
          <p>{error || 'No pudimos cargar tu progreso.'}</p>
          <Button className="mt-16" size="sm" variant="secondary" onClick={cargar}>
            REINTENTAR
          </Button>
        </div>
      </AppLayout>
    );
  }

  const variacion = data.volumen?.variacion || 0;
  const mejor = data.ejercicio?.mejor;
  const peso = data.peso;

  return (
    <AppLayout>
      <div className="page-header__top">
        <Logo size={26} />
        <span className="pill">Últimas 4 semanas</span>
      </div>
      <header className="page-header">
        <Eyebrow>06 / TU EVOLUCIÓN</Eyebrow>
        <h1 className="h1">PROGRESO</h1>
        <p className="muted">Mira todo lo que construiste con constancia.</p>
      </header>

      <Card>
        <div className="row between">
          <span className="card-title">VOLUMEN SEMANAL</span>
          <span className={`pill ${variacion >= 0 ? 'pill--green' : ''}`}>
            {variacion >= 0 ? '+' : ''}
            {variacion}%
          </span>
        </div>
        <p className="tiny mt-8 muted" style={{}}>
          Volumen en kg · 4 semanas
        </p>
        <div className="bar-chart">
          {semanas.map((s, i) => (
            <div className="bar-col" key={s.semana}>
              <span className="bar-col__value">{numero(s.volumen)}</span>
              <div
                className={`bar ${i === semanas.length - 1 ? 'bar--current' : ''}`}
                style={{ height: `${Math.max(6, (s.volumen / maxVolumen) * 100)}%` }}
              />
              <span className="bar-col__label">{s.etiqueta.split('–')[0].trim()}</span>
            </div>
          ))}
        </div>
        <p className="tiny mt-12 muted" style={{}}>
          {variacion >= 0
            ? `Tu volumen subió ${variacion}% en las últimas 4 semanas.`
            : `Esta semana bajó ${Math.abs(variacion)}%. Retomar también cuenta.`}
        </p>
        <Origen tidb={['resumen_sesion']} mongo={['workout_logs']} />
      </Card>

      <Card>
        <div className="row between">
          <span className="card-title">{data.ejercicio?.nombre || 'PRESS INCLINADO'}</span>
          {mejor && (
            <span className="pill pill--green">
              {mejor.desde} → {mejor.hasta} kg
            </span>
          )}
        </div>
        <p className="tiny mt-8 muted" style={{}}>
          Mejor serie por sesión
        </p>
        {data.ejercicio?.puntos?.length ? (
          <>
            <LineChart puntos={data.ejercicio.puntos} />
            <div className="chart-caption">
              <span>{fechaCorta(data.ejercicio.puntos[0].fecha)}</span>
              <span>{fechaCorta(data.ejercicio.puntos[data.ejercicio.puntos.length - 1].fecha)}</span>
            </div>
          </>
        ) : (
          <p className="muted mt-12">
            {data.degradado
              ? 'Historial no disponible temporalmente. Tus datos de TiDB siguen intactos.'
              : 'Aún no hay suficientes registros de este ejercicio.'}
          </p>
        )}
        <Origen tidb={['ejercicios']} mongo={['workout_logs']} />
      </Card>

      <Card>
        <div className="card-title">RÉCORDS PERSONALES</div>
        {data.records?.length ? (
          data.records.map((r) => (
            <div className="pr-row" key={r.nombre}>
              <div>
                <div className="pr-row__name">{r.nombre}</div>
                <div className="tiny muted" style={{}}>
                  {r.grupo_muscular} · {fechaCorta(r.fecha)}
                </div>
              </div>
              <span className="pr-row__value">{r.kg} kg</span>
            </div>
          ))
        ) : (
          <p className="muted mt-8">Completa sesiones para ver tus récords.</p>
        )}
        <Origen tidb={['resumen_sesion']} mongo={['workout_logs']} />
      </Card>

      <Card>
        <div className="card-title mb-12">BALANCE MUSCULAR</div>
        {balance.length ? (
          <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
            <BodyFigure balance={balance} />
            <div className="grow">
              {balance.map((b) => (
                <div className="balance-row" key={b.grupo}>
                  <span>{b.grupo}</span>
                  <div className="balance-row__track">
                    <div
                      className="balance-row__fill"
                      style={{ width: `${(b.porcentaje / mayorBalance) * 100}%` }}
                    />
                  </div>
                  <span className="tiny mt-12 muted" style={{}}>{b.porcentaje}%</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="muted">
            {data.degradado
              ? 'Balance no disponible mientras MongoDB se recupera.'
              : 'Entrena para ver el volumen por grupo muscular.'}
          </p>
        )}
        <Origen mongo={['workout_logs']} tidb={['resumen_sesion', 'ejercicios']} />
      </Card>

      <Card>
        <div className="row between">
          <span className="card-title">PESO</span>
          <span className="pill">Último mes</span>
        </div>
        {peso ? (
          <div className="row between mt-8" style={{ alignItems: 'flex-end' }}>
            <div className="weight-value">
              {Number(peso.valor).toFixed(1)}
              <span style={{ fontSize: 18, fontStyle: 'normal' }}> kg</span>
            </div>
            <span className="pill">
              {peso.variacion > 0 ? '+' : ''}
              {peso.variacion} kg este mes
            </span>
          </div>
        ) : (
          <p className="muted mt-8">Aún no hay métricas corporales registradas.</p>
        )}
        <Origen mongo={['metricas_corporales']} />
      </Card>

      <TecnicaHistorial titulo="MEJORA DE TÉCNICA" limit={3} compact />

      <p className="account-note">Los datos se actualizan al finalizar cada sesión.</p>
    </AppLayout>
  );
}
