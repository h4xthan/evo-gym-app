import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/Layout.jsx';
import Logo from '../components/Logo.jsx';
import Origen from '../components/Origen.jsx';
import TecnicaHistorial from '../components/TecnicaHistorial.jsx';
import { Button, Card, Eyebrow, ThemeToggle, Toggle } from '../components/ui.jsx';
import { IconChevron, IconTrophy } from '../components/Icons.jsx';
import { api } from '../lib/api.js';
import { fechaCorta } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';

const TITULOS = [
  { nombre: 'Iniciado', semanas: 1 },
  { nombre: 'Constante', semanas: 4 },
  { nombre: 'Disciplinado', semanas: 8 },
  { nombre: 'Imparable', semanas: 12 },
  { nombre: 'EVO', semanas: 24 },
];

function iniciales(nombre = '') {
  return nombre
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export default function Perfil() {
  const navigate = useNavigate();
  const { usuario, cerrarSesion, cambiarDemo, refrescar } = useAuth();
  const { mostrarAviso, origen, setOrigen, consultarSalud, tema, setTema } = useUi();
  const [data, setData] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('evo-perfil') || 'null');
    } catch {
      return null;
    }
  });
  const [cargando, setCargando] = useState(!data);
  const [error, setError] = useState('');
  const [comprando, setComprando] = useState(false);
  const [recalculando, setRecalculando] = useState(false);
  const [demoPanel, setDemoPanel] = useState(false);
  const [perfilesDemo, setPerfilesDemo] = useState([]);
  const [fallas, setFallas] = useState({ habilitado: false, tidb: false, mongodb: false });
  const [respaldando, setRespaldando] = useState(false);
  const taps = useRef(0);
  const tapTimer = useRef(null);

  async function cargar() {
    setCargando(true);
    setError('');
    try {
      const res = await api.get('/api/perfil');
      setData(res);
      localStorage.setItem('evo-perfil', JSON.stringify(res));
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

  async function cargarDemo() {
    try {
      const res = await api.get('/api/demo/perfiles');
      setPerfilesDemo(res.perfiles || []);
    } catch {
      setPerfilesDemo([]);
    }
  }

  function onLogoTap() {
    taps.current += 1;
    clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => {
      taps.current = 0;
    }, 1500);
    if (taps.current >= 5) {
      taps.current = 0;
      setDemoPanel(true);
      cargarDemo();
      cargarFallas();
      mostrarAviso('Panel de demo activado.', 'success');
    }
  }

  async function cambiarConsent(clave, valor) {
    const antes = data;
    setData({ ...data, consentimientos: { ...data.consentimientos, [clave]: valor ? 1 : 0 } });
    try {
      await api.put('/api/perfil', {
        consentimientos: { ...data.consentimientos, [clave]: valor ? 1 : 0 },
      });
    } catch (err) {
      setData(antes);
      mostrarAviso(err.message, 'error');
    }
  }

  async function comprar() {
    setComprando(true);
    try {
      const res = await api.post('/api/compras', { plan: 'premium' });
      mostrarAviso(res.mensaje, 'success');
      await cargar();
      await refrescar();
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setComprando(false);
    }
  }

  async function recalcular() {
    setRecalculando(true);
    try {
      const res = await api.post('/api/riesgo/recalcular', {});
      mostrarAviso(`Riesgo recalculado: ${res.nivel} (${res.puntaje}).`, 'success');
      await cargar();
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setRecalculando(false);
    }
  }

  async function cargarFallas() {
    try {
      const res = await api.get('/api/demo/fallas/estado');
      setFallas(res);
    } catch {
      setFallas({ habilitado: false, tidb: false, mongodb: false });
    }
  }

  async function cambiarFalla(base, accion) {
    try {
      const res = await api.post('/api/demo/fallas', { base, accion });
      setFallas(res.estado || res);
      await consultarSalud();
      const nombreBase = base === 'tidb' ? 'TiDB' : base === 'mongodb' ? 'MongoDB' : 'Bases';
      if (accion === 'caer') {
        mostrarAviso(
          res.respaldo?.archivo
            ? `${nombreBase} caída para la demostración. Respaldo automático guardado: ${res.respaldo.archivo}`
            : `${nombreBase} caída para la demostración. El respaldo automático no se pudo completar.`,
          res.respaldo?.archivo ? 'info' : 'error',
        );
      } else {
        mostrarAviso('Bases recuperadas.', 'success');
      }
    } catch (err) {
      mostrarAviso(err.message, 'error');
    }
  }

  async function descargarRespaldo() {
    setRespaldando(true);
    try {
      const res = await api.descargar('/api/respaldo', `evo-respaldo-${Date.now()}.json`);
      mostrarAviso(
        res?.degradado
          ? 'Respaldo descargado sin el historial de MongoDB.'
          : 'Respaldo descargado con TiDB y MongoDB.',
        res?.degradado ? 'error' : 'success',
      );
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setRespaldando(false);
    }
  }

  async function usarPerfil(clave) {
    try {
      const res = await cambiarDemo(clave);
      mostrarAviso(`Ahora eres ${res.usuario.nombre}.`, 'success');
      navigate('/inicio');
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
          <p>{error || 'No pudimos cargar tu perfil.'}</p>
          <Button className="mt-16" size="sm" variant="secondary" onClick={cargar}>
            REINTENTAR
          </Button>
        </div>
      </AppLayout>
    );
  }

  const { usuario: u, racha, titulos, suscripcion, consentimientos, riesgo } = data;
  const ganados = new Set((titulos || []).map((t) => t.nombre));
  const premium = suscripcion && suscripcion.estado === 'activa';

  return (
    <AppLayout>
      <div className="page-header__top">
        <Logo size={26} onClick={onLogoTap} />
        <span className="pill">{racha?.en_pausa ? 'Racha en pausa' : 'Racha activa'}</span>
      </div>

      <div className="profile-head">
        <span className="avatar">{iniciales(u.nombre)}</span>
        <div>
          <h1 className="h1" style={{ fontSize: 25, margin: 0 }}>
            {u.nombre}
          </h1>
          <p className="tiny mt-8 muted" style={{}}>
            {u.email}
          </p>
          <div className="row mt-8" style={{ flexWrap: 'wrap' }}>
            <span className="pill">{u.objetivo}</span>
            <span className="pill">{u.nivel}</span>
          </div>
          <Origen tidb={['usuarios']} />
        </div>
      </div>

      <Card>
        <div className="row between">
          <span className="card-title">MI RACHA</span>
          <span className="pill pill--green">{racha?.titulo || 'Iniciado'}</span>
        </div>
        <div className="grid-3 mt-12">
          <div className="result-stat">
            <div className="result-stat__value">{racha?.racha_actual || 0}</div>
            <div className="result-stat__label">ACTUAL</div>
          </div>
          <div className="result-stat">
            <div className="result-stat__value">{racha?.racha_maxima || 0}</div>
            <div className="result-stat__label">MÁXIMA</div>
          </div>
          <div className="result-stat">
            <div className="result-stat__value">{racha?.semanas_cumplidas || 0}</div>
            <div className="result-stat__label">CUMPLIDAS</div>
          </div>
        </div>
        <Origen tidb={['rachas', 'usuarios']} />
      </Card>

      <Card>
        <div className="row between">
          <span className="card-title">TÍTULOS OBTENIDOS</span>
          <IconTrophy style={{ color: 'var(--evo-green)' }} />
        </div>
        <div className="mt-12">
          {TITULOS.map((t) => (
            <span
              key={t.nombre}
              className={`title-badge ${ganados.has(t.nombre) ? 'title-badge--earned' : ''}`}
            >
              {t.nombre} · {t.semanas} sem
            </span>
          ))}
        </div>
        {(titulos || []).length > 0 && (
          <p className="tiny mt-8 muted" style={{}}>
            Último hito: {titulos[titulos.length - 1].nombre} · {fechaCorta(titulos[titulos.length - 1].fecha)}
          </p>
        )}
        <Origen tidb={['titulos', 'hitos']} />
      </Card>

      <div className="section-label">
        <span>AJUSTES</span>
      </div>
      <Card>
        <div className="settings-row" style={{ display: 'block' }}>
          <div style={{ marginBottom: 10 }}>
            <div className="settings-row__title">Apariencia</div>
            <div className="settings-row__sub">Elige claro, oscuro o automático.</div>
          </div>
          <ThemeToggle value={tema} onChange={setTema} />
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-row__title">Notificaciones</div>
            <div className="settings-row__sub">Recordatorios amables de tus días de entreno.</div>
          </div>
          <Toggle
            checked={Boolean(consentimientos?.notificaciones)}
            onChange={(v) => cambiarConsent('notificaciones', v)}
            label="Notificaciones"
          />
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-row__title">Avisar a mi compañero</div>
            <div className="settings-row__sub">Que pueda acompañarte si te alejas un tiempo.</div>
          </div>
          <Toggle
            checked={Boolean(consentimientos?.avisar_companero)}
            onChange={(v) => cambiarConsent('avisar_companero', v)}
            label="Avisar a mi compañero"
          />
        </div>
        <div className="settings-row">
          <div>
            <div className="settings-row__title">Mostrar origen de datos</div>
            <div className="settings-row__sub">Chips TiDB / MongoDB para la defensa académica.</div>
          </div>
          <Toggle checked={origen} onChange={setOrigen} label="Mostrar origen de datos" />
        </div>
        <button type="button" className="link-row" onClick={() => navigate('/onboarding')}>
          <span>Editar mi plan y compromiso</span>
          <span className="arrow">
            <IconChevron />
          </span>
        </button>
        <div className="settings-row">
          <div>
            <div className="settings-row__title">Respaldo de mis datos</div>
            <div className="settings-row__sub">Descarga tus datos de TiDB y MongoDB en JSON.</div>
          </div>
        </div>
        <Button
          className="mt-8"
          size="sm"
          variant="secondary"
          onClick={descargarRespaldo}
          disabled={respaldando}
        >
          {respaldando ? 'PREPARANDO…' : 'RESPALDO DE MIS DATOS · DESCARGAR JSON'}
        </Button>
        <Origen tidb={['usuarios', 'consentimientos']} />
      </Card>

      <Card>
        <div className="row between">
          <span className="card-title">¿POR QUÉ ME SUGIRIERON UNA SESIÓN CORTA?</span>
          <span className="pill pill--green">{riesgo?.nivel || 'sin datos'}</span>
        </div>
        <p className="muted mt-8">
          Puntaje de riesgo: {riesgo?.puntaje ?? 0}/100. Los factores que más aportan:
        </p>
        <div className="mt-8">
          {(riesgo?.factores || []).map((f) => (
            <div className="factor-row" key={f.indicador || f.nombre}>
              <span className="factor-row__peso">{Math.round(f.aporte)}</span>
              <div>
                <div className="settings-row__title">{f.nombre}</div>
                <div className="settings-row__sub">{f.detalle}</div>
              </div>
            </div>
          ))}
          {(!riesgo || !riesgo.factores?.length) && (
            <p className="muted">Aún no hay suficientes datos. Sigue registrando sesiones.</p>
          )}
        </div>
        <Button className="mt-12" size="sm" variant="secondary" onClick={recalcular} disabled={recalculando}>
          {recalculando ? 'CALCULANDO…' : 'RECALCULAR RIESGO'}
        </Button>
        <Origen tidb={['riesgo_abandono', 'intervenciones']} />
      </Card>

      <TecnicaHistorial titulo="ANÁLISIS DE TÉCNICA" limit={3} compact />

      <Card className={premium ? 'card--outline' : 'card--highlight'}>
        <div className="row between">
          <Eyebrow className={premium ? '' : 'black'}>EVO PREMIUM</Eyebrow>
          <span className={`pill ${premium ? 'pill--green' : 'pill--on-dark'}`}>
            {premium ? 'ACTIVO' : 'SIMULADO'}
          </span>
        </div>
        <h2 className="h2 mt-8" style={{ color: premium ? 'var(--text)' : 'var(--on-accent)' }}>
          {premium ? 'TU PLAN PREMIUM ESTÁ ACTIVO' : 'MÁS ACOMPAÑAMIENTO, MISMA CALMA'}
        </h2>
        <p className="muted mt-8">
          {premium
            ? `Plan ${suscripcion.plan} · sin cobros reales en esta demo.`
            : 'Análisis ampliado, metas compartidas y planes de rescate personalizados. Sin cobro real.'}
        </p>
        {!premium && (
          <Button className="mt-12" variant="dark" onClick={comprar} disabled={comprando}>
            {comprando ? 'PROCESANDO…' : 'ACTIVAR POR $149 / MES'}
          </Button>
        )}
        <Origen tidb={['suscripciones']} />
      </Card>

      {demoPanel && (
        <Card className="card--outline">
          <div className="row between">
            <span className="card-title">PANEL DE DEMO</span>
            <button type="button" className="btn btn--text" onClick={() => setDemoPanel(false)}>
              Ocultar
            </button>
          </div>
          <p className="muted mt-8">
            Cambia de perfil y recalcula el riesgo al instante para mostrar los cuatro niveles.
          </p>
          <div className="mt-12">
            {perfilesDemo.map((p) => (
              <button
                key={p.clave}
                type="button"
                className={`demo-btn ${p.email === u.email ? 'demo-btn--active' : ''}`}
                onClick={() => usarPerfil(p.clave)}
                disabled={!p.disponible}
              >
                <span>
                  {p.nombre}
                  <small>
                    {p.descripcion}
                    {!p.disponible ? ' · ejecuta npm run seed' : ''}
                  </small>
                </span>
                <span className="arrow">→</span>
              </button>
            ))}
          </div>
          <Button className="mt-8" size="sm" variant="secondary" onClick={recalcular} disabled={recalculando}>
            RECALCULAR RIESGO AHORA
          </Button>
          {fallas.habilitado && (
            <div className="mt-12">
              <div className="card-title">CAÍDAS CONTROLADAS</div>
              <p className="muted mt-8">
                Provoca fallos reales de conexión y recupéralos para la demostración.
              </p>
              <div className="mt-8">
                <span className={`pill ${fallas.tidb ? 'pill--on-dark' : 'pill--green'}`}>
                  TiDB {fallas.tidb ? 'CAÍDA' : 'OK'}
                </span>{' '}
                <span className={`pill ${fallas.mongodb ? 'pill--on-dark' : 'pill--green'}`}>
                  MongoDB {fallas.mongodb ? 'CAÍDA' : 'OK'}
                </span>
              </div>
              <div className="mt-8" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <Button size="sm" variant="secondary" onClick={() => cambiarFalla('tidb', 'caer')} disabled={fallas.tidb}>
                  CAER TiDB
                </Button>
                <Button size="sm" variant="secondary" onClick={() => cambiarFalla('tidb', 'recuperar')} disabled={!fallas.tidb}>
                  RECUPERAR TiDB
                </Button>
                <Button size="sm" variant="secondary" onClick={() => cambiarFalla('mongodb', 'caer')} disabled={fallas.mongodb}>
                  CAER MongoDB
                </Button>
                <Button size="sm" variant="secondary" onClick={() => cambiarFalla('mongodb', 'recuperar')} disabled={!fallas.mongodb}>
                  RECUPERAR MongoDB
                </Button>
                <Button size="sm" variant="secondary" onClick={() => cambiarFalla('todas', 'recuperar')}>
                  RECUPERAR AMBAS
                </Button>
              </div>
            </div>
          )}
          <Origen tidb={['usuarios', 'riesgo_abandono']} />
        </Card>
      )}

      <Button
        variant="ghost"
        onClick={() => {
          cerrarSesion();
          navigate('/', { replace: true });
        }}
      >
        CERRAR SESIÓN
      </Button>
      <p className="account-note">
        EVO · Evoluciona a tu ritmo · Universidad Politécnica de Sinaloa
      </p>
    </AppLayout>
  );
}
