import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { SystemBanner } from '../components/SystemBanners.jsx';
import { Button, Card, Eyebrow, Field, Input } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { api } from '../lib/api.js';
import { ordenarLetrasDias } from '../lib/format.js';

const OBJETIVOS = ['Ganar fuerza', 'Sentirme más saludable', 'Crear constancia'];
const NIVELES = ['Principiante', 'Intermedio', 'Avanzado'];
const DIAS = [
  { letra: 'L', nombre: 'lunes' },
  { letra: 'M', nombre: 'martes' },
  { letra: 'X', nombre: 'miércoles' },
  { letra: 'J', nombre: 'jueves' },
  { letra: 'V', nombre: 'viernes' },
  { letra: 'S', nombre: 'sábado' },
  { letra: 'D', nombre: 'domingo' },
];
const IDENTIDADES = [
  { valor: 'Una persona constante', meta: 'Tu enfoque: aparecer cada semana' },
  { valor: 'Fuerza en progreso', meta: 'Tu enfoque: cada vez más fuerte' },
];

function hora12(hora) {
  const [h, m] = hora.split(':').map(Number);
  const sufijo = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${sufijo}`;
}

export default function Onboarding() {
  const navigate = useNavigate();
  const { autenticado } = useAuth();
  const { mostrarAviso } = useUi();
  const [paso, setPaso] = useState(0);
  const [objetivo, setObjetivo] = useState('Crear constancia');
  const [nivel, setNivel] = useState('Principiante');
  const [meta, setMeta] = useState(3);
  const [dias, setDias] = useState(['L', 'M', 'X']);
  const [hora, setHora] = useState('18:00');
  const [identidad, setIdentidad] = useState('Una persona constante');
  const [guardando, setGuardando] = useState(false);

  function alternarDia(letra) {
    setDias((actual) => {
      const siguiente = actual.includes(letra)
        ? actual.filter((d) => d !== letra)
        : [...actual, letra];
      return siguiente.length ? ordenarLetrasDias(siguiente) : actual;
    });
  }

  function guardarBorrador() {
    localStorage.setItem(
      'evo-onboarding',
      JSON.stringify({
        objetivo,
        nivel,
        meta,
        dias: ordenarLetrasDias(dias),
        hora,
        identidad,
      }),
    );
  }

  async function finalizar() {
    if (!ordenarLetrasDias(dias).length) {
      mostrarAviso('Elige al menos un día para entrenar.', 'error');
      return;
    }
    if (!hora) {
      mostrarAviso('Elige la hora en que vas a entrenar.', 'error');
      return;
    }
    guardarBorrador();
    if (!autenticado) {
      navigate('/entrar', { state: { modo: 'registro', desde: '/inicio' } });
      return;
    }
    setGuardando(true);
    try {
      await api.put('/api/perfil', {
        objetivo,
        nivel,
        meta_semanal: meta,
        dias_entreno: ordenarLetrasDias(dias).join(','),
        hora_planificada: hora,
        identidad,
      });
      localStorage.removeItem('evo-onboarding');
      mostrarAviso('Tu plan quedó guardado.', 'success');
      navigate('/inicio', { replace: true });
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setGuardando(false);
    }
  }

  const diasOrdenados = ordenarLetrasDias(dias);
  const diaElegido = DIAS.find((d) => d.letra === diasOrdenados[0])?.nombre || 'lunes';
  const compromiso = `Si es ${diaElegido} a las ${hora12(hora)}, entonces voy al gym.`;
  const resumenDias = DIAS.filter((d) => diasOrdenados.includes(d.letra))
    .map((d) => d.nombre.slice(0, 3).toUpperCase())
    .join(' · ');

  return (
    <div className="app-shell">
      <div className="app-content">
        <SystemBanner />
        <div className="page-header__top">
          <Logo size={24} />
          <span className="tiny" style={{ color: '#777' }}>
            {paso + 1} / 3
          </span>
        </div>

        <Eyebrow>PASO 0{paso + 1} DE 03</Eyebrow>

        {paso === 0 && (
          <>
            <h1 className="h1">EMPIEZA POR TI</h1>
            <p className="muted mb-12">No importa dónde comiences; importa tu siguiente paso.</p>

            <div className="section-label">
              <span>¿CUÁL ES TU OBJETIVO?</span>
            </div>
            <div>
              {OBJETIVOS.map((o) => (
                <button
                  type="button"
                  key={o}
                  className={`option ${objetivo === o ? 'option--active' : ''}`}
                  onClick={() => setObjetivo(o)}
                >
                  {o}
                  {objetivo === o && <span className="option__meta">ELEGIDO</span>}
                </button>
              ))}
            </div>

            <div className="section-label">
              <span>TU NIVEL ACTUAL</span>
            </div>
            <div className="grid-3">
              {NIVELES.map((n) => (
                <button
                  type="button"
                  key={n}
                  className={`option ${nivel === n ? 'option--active' : ''}`}
                  style={{ marginBottom: 0, justifyContent: 'center', padding: '12px 6px', fontSize: 11 }}
                  onClick={() => setNivel(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        )}

        {paso === 1 && (
          <>
            <h1 className="h1">DEFINE TU META</h1>
            <p className="muted mb-12">Una meta realista que se adapte a tus semanas.</p>

            <div className="section-label">
              <span>MI OBJETIVO SEMANAL</span>
            </div>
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

            <div className="section-label">
              <span>¿QUÉ DÍAS TE QUEDAN MEJOR?</span>
            </div>
            <div className="days">
              {DIAS.map((d) => (
                <button
                  type="button"
                  key={d.letra}
                  className={`day ${dias.includes(d.letra) ? 'day--active' : ''}`}
                  onClick={() => alternarDia(d.letra)}
                  aria-label={d.nombre}
                >
                  {d.letra}
                </button>
              ))}
            </div>

            <Card className="mt-16">
              <div className="card-title">CONSTANCIA FLEXIBLE</div>
              <p className="muted mt-8">
                Tendrás 1 día de gracia cada semana. Si un día se complica, podemos ajustar sin perder tu progreso.
              </p>
            </Card>
          </>
        )}

        {paso === 2 && (
          <>
            <h1 className="h1">DALE UN LUGAR</h1>
            <p className="muted mb-12">Haz que entrenar sea parte de tu agenda.</p>

            <div className="section-label">
              <span>¿CUÁNDO VAS A ENTRENAR?</span>
            </div>
            <div className="days mb-12">
              {DIAS.map((d) => (
                <button
                  type="button"
                  key={d.letra}
                  className={`day ${dias.includes(d.letra) ? 'day--active' : ''}`}
                  onClick={() => alternarDia(d.letra)}
                  aria-label={d.nombre}
                >
                  {d.letra}
                </button>
              ))}
            </div>
            <Field label="HORA">
              <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
            </Field>
            {resumenDias && (
              <div className="agenda-resumen" aria-label={`Agenda: ${resumenDias} a las ${hora}`}>
                <span>{resumenDias}</span>
                <strong>{hora}</strong>
              </div>
            )}

            <Card>
              <div className="card-title">MI COMPROMISO</div>
              <p className="mt-8" style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>
                “{compromiso}”
              </p>
            </Card>

            <div className="section-label">
              <span>¿QUIÉN QUIERES SER?</span>
            </div>
            {IDENTIDADES.map((i) => (
              <button
                type="button"
                key={i.valor}
                className={`option ${identidad === i.valor ? 'option--active' : ''}`}
                onClick={() => setIdentidad(i.valor)}
              >
                <span>
                  {i.valor}
                  <small className="option__meta" style={{ display: 'block', marginTop: 3 }}>
                    {i.meta}
                  </small>
                </span>
                {identidad === i.valor && <span>✓</span>}
              </button>
            ))}
          </>
        )}

        <div className="mt-24">
          {paso > 0 && (
            <button type="button" className="btn btn--text mb-12" onClick={() => setPaso(paso - 1)}>
              ← Volver
            </button>
          )}
          {paso < 2 ? (
            <Button
              size="lg"
              onClick={() => {
                guardarBorrador();
                setPaso(paso + 1);
              }}
            >
              CONTINUAR
            </Button>
          ) : (
            <Button size="lg" onClick={finalizar} disabled={guardando}>
              {guardando ? 'GUARDANDO…' : 'COMENZAR EN EVO'}
            </Button>
          )}
        </div>

        <div className="welcome__dots" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={`dot-nav ${paso === i ? 'dot-nav--active' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
