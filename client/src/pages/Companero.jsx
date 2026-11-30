import { useEffect, useState } from 'react';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import Sheet from '../components/Sheet.jsx';
import { Button, Card, Eyebrow, ProgressBar } from '../components/ui.jsx';
import { IconMessage } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { fechaCorta, primerNombre } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';

const MENSAJES = ['¡Buen entrenamiento!', '¡Bien hecho!', 'Vamos a nuestro ritmo'];

export default function Companero() {
  const { usuario } = useAuth();
  const { mostrarAviso, mongoCaido } = useUi();
  const [data, setData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-companero') || 'null');
    } catch {
      return null;
    }
  });
  const [cargando, setCargando] = useState(!data);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(false);
  const [sugerencias, setSugerencias] = useState([]);
  const [enviando, setEnviando] = useState(false);

  async function cargar() {
    setCargando(true);
    setError('');
    try {
      const res = await api.get('/api/companero');
      setData(res);
      setSugerencias(res.sugerencia || []);
      localStorage.setItem('evo-companero', JSON.stringify(res));
    } catch (err) {
      setError(err.message);
      try {
        const cache = JSON.parse(localStorage.getItem('evo-companero') || 'null');
        if (cache) setData(cache);
      } catch {
        /* sin caché */
      }
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enviar(texto) {
    setEnviando(true);
    try {
      const res = await api.post('/api/companero/mensajes', { texto });
      setData((actual) => ({
        ...actual,
        mensajes: [...(actual.mensajes || []), res.mensaje],
      }));
      mostrarAviso('Mensaje enviado. Un mensaje suma.', 'success');
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setEnviando(false);
    }
  }

  async function abrirBuscador() {
    setSheet(true);
    try {
      const res = await api.get('/api/companero/sugerencias');
      setSugerencias(res.sugerencias || []);
    } catch {
      /* conservamos las que ya teníamos */
    }
  }

  async function elegir(companeroId) {
    try {
      await api.post('/api/companero', { companero_id: companeroId });
      setSheet(false);
      mostrarAviso('Compañero de constancia actualizado.', 'success');
      cargar();
    } catch (err) {
      mostrarAviso(err.message, 'error');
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
          <p>{error || 'No pudimos cargar tu compañero.'}</p>
          <Button className="mt-16" size="sm" variant="secondary" onClick={cargar}>
            REINTENTAR
          </Button>
        </div>
      </AppLayout>
    );
  }

  const { pareja, meta_compartida: meta } = data;

  return (
    <AppLayout>
      <div className="page-header__top">
        <Logo size={26} />
        <span className="pill">Compañero</span>
      </div>
      <header className="page-header">
        <Eyebrow>07 / NO LO HACES SOLO</Eyebrow>
        <h1 className="h1">JUNTOS SUMAMOS</h1>
        <p className="muted">Acompañarse también es parte del hábito.</p>
      </header>

      {!pareja && (
        <>
          <Card className="card--outline">
            <div className="card-title">AÚN NO TIENES COMPAÑERO</div>
            <p className="muted mt-8">
              Te sugerimos personas con una meta semanal parecida a la tuya. Un mensaje suma.
            </p>
            <Button className="mt-12" size="sm" onClick={abrirBuscador}>
              BUSCAR COMPAÑERO
            </Button>
            <Origen tidb={['parejas_responsabilidad']} />
          </Card>
          {sugerencias.map((s) => (
            <Card key={s.id} className="card--tight">
              <div className="row between">
                <div>
                  <div className="exercise-row__name">{s.nombre}</div>
                  <div className="tiny mt-8" style={{ color: '#8b8b8b' }}>
                    {s.meta_semanal} sesiones/semana · {s.nivel}
                  </div>
                </div>
                <Button size="sm" onClick={() => elegir(s.id)}>
                  ELEGIR
                </Button>
              </div>
            </Card>
          ))}
        </>
      )}

      {pareja && (
        <>
          <Card className="card--highlight">
            <div className="partner-head">
              <span className="avatar">{primerNombre(pareja.nombre)[0]}</span>
              <div className="grow">
                <div className="card-title">{pareja.nombre.toUpperCase()}</div>
                <p className="tiny mt-8" style={{ color: 'rgba(0,0,0,.64)' }}>
                  Tu compañera de constancia ·{' '}
                  {pareja.consentimiento
                    ? pareja.entreno_hoy
                      ? 'Entrenó hoy'
                      : 'Aún no entrena hoy'
                    : 'Actividad privada'}
                </p>
              </div>
              <IconMessage />
            </div>
            <Origen tidb={['parejas_responsabilidad']} mongo={['feed_actividad']} />
          </Card>

          <Card>
            <div className="row between">
              <span className="card-title">META COMPARTIDA</span>
              <span className="pill pill--green">
                {meta?.mi_semana}/{meta?.mi_meta}
              </span>
            </div>
            <div className="duel-progress">
              <div className="duel-row">
                <span>TÚ</span>
                <ProgressBar value={((meta?.mi_semana || 0) / (meta?.mi_meta || 3)) * 100} />
                <span style={{ textAlign: 'right' }}>{meta?.mi_semana}/{meta?.mi_meta}</span>
              </div>
              <div className="duel-row">
                <span>SEMANA DE {primerNombre(pareja.nombre).toUpperCase()}</span>
                <ProgressBar value={((meta?.su_semana || 0) / (meta?.su_meta || 3)) * 100} tone="soft" />
                <span style={{ textAlign: 'right' }}>{meta?.su_semana}/{meta?.su_meta}</span>
              </div>
            </div>
            <p className="tiny mt-12" style={{ color: '#8c8c8c' }}>
              Racha actual: tú {meta?.mi_racha || 0} · {primerNombre(pareja.nombre)} {meta?.su_racha || 0} semanas
            </p>
            <Origen tidb={['rachas', 'parejas_responsabilidad']} />
          </Card>

          <Card>
            <div className="card-title">UN MENSAJE SUMA</div>
            <div className="message-options">
              {MENSAJES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className="chip"
                  onClick={() => enviar(m)}
                  disabled={enviando || mongoCaido}
                >
                  {m}
                </button>
              ))}
            </div>
            {data.mensajes?.length > 0 && (
              <div className="stack mt-16">
                {data.mensajes.slice(-5).map((m) => (
                  <div
                    key={m._id || `${m.fecha}-${m.texto}`}
                    className={`message-bubble ${
                      Number(m.de_usuario_id) === Number(usuario?.id) ? 'message-bubble--mine' : ''
                    }`}
                  >
                    {m.texto}
                    <span className="tiny" style={{ display: 'block', marginTop: 3, opacity: 0.6 }}>
                      {fechaCorta(m.fecha)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {mongoCaido && (
              <p className="tiny mt-12" style={{ color: '#9a9a9a' }}>
                Los mensajes no están disponibles temporalmente.
              </p>
            )}
            <Origen mongo={['mensajes_companeros']} />
          </Card>

          <Card>
            <div className="card-title">ACTIVIDAD COMPARTIDA</div>
            {data.actividad?.length ? (
              data.actividad.map((a) => (
                <div className="activity-row" key={a._id || `${a.fecha}-${a.texto}`}>
                  <span className="dot" />
                  <div>
                    <div>{a.texto}</div>
                    <div className="tiny" style={{ color: '#7f7f7f', marginTop: 2 }}>
                      {fechaCorta(a.fecha)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted mt-8">
                {mongoCaido
                  ? 'La actividad compartida no está disponible temporalmente.'
                  : 'Aún no hay actividad para mostrar.'}
              </p>
            )}
            <Origen mongo={['feed_actividad']} />
          </Card>

          <Button variant="secondary" onClick={abrirBuscador}>
            BUSCAR O CAMBIAR COMPAÑERO
          </Button>
        </>
      )}

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Compañero de constancia">
        <p className="muted mb-12">Personas con metas y nivel similares.</p>
        {sugerencias.map((s) => (
          <button key={s.id} type="button" className="demo-btn" onClick={() => elegir(s.id)}>
            <span>
              {s.nombre}
              <small>
                {s.meta_semanal} sesiones/semana · {s.nivel} · {s.objetivo}
              </small>
            </span>
            <span className="arrow">→</span>
          </button>
        ))}
        {sugerencias.length === 0 && <p className="muted">No hay más usuarios disponibles en la demo.</p>}
      </Sheet>
    </AppLayout>
  );
}
