import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { SystemBanner } from '../components/SystemBanners.jsx';
import { Button, Card, Field, Input, LevelMeter, Segmented, Toggle, WeekSchedule } from '../components/ui.jsx';
import { IconDumbbell, IconFlame, IconShield } from '../components/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { api } from '../lib/api.js';
import { NIVELES, OBJETIVOS, planDe } from '../lib/planes.js';
import { ordenarLetrasDias } from '../lib/format.js';

const DIAS = [
  { letra: 'L', nombre: 'Lunes' },
  { letra: 'M', nombre: 'Martes' },
  { letra: 'X', nombre: 'Miércoles' },
  { letra: 'J', nombre: 'Jueves' },
  { letra: 'V', nombre: 'Viernes' },
  { letra: 'S', nombre: 'Sábado' },
  { letra: 'D', nombre: 'Domingo' },
];

const ICONOS = {
  fuerza: IconDumbbell,
  salud: IconShield,
  constancia: IconFlame,
};

const NIVELES_DESC = {
  principiante: 'Nuevo o volviendo después de un parón.',
  intermedio: 'Entreno con regularidad desde hace meses.',
  avanzado: 'Entreno constante desde hace más de 6 meses.',
};

const FRANJAS = [
  { id: 'manana', label: 'Mañana', rango: '6–11 h', hora: '07:00' },
  { id: 'tarde', label: 'Tarde', rango: '12–17 h', hora: '14:00' },
  { id: 'noche', label: 'Noche', rango: '18–23 h', hora: '18:00' },
];

const MINUTOS = [
  { id: 30, label: '30 min' },
  { id: 45, label: '45 min' },
  { id: 60, label: '60 min' },
  { id: 75, label: '75 min' },
];

const IDENTIDADES = {
  'Ganar fuerza': 'Fuerza en progreso',
  'Sentirme más saludable': 'Una persona constante',
  'Crear constancia': 'Una persona constante',
};

function hora12(hora) {
  if (!hora) return '';
  const [h, m] = hora.split(':').map(Number);
  const sufijo = h >= 12 ? 'pm' : 'am';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${sufijo}`;
}

function franjaDeHora(hora) {
  const h = Number(String(hora).slice(0, 2));
  if (h < 12) return 'manana';
  if (h < 18) return 'tarde';
  return 'noche';
}

export default function Onboarding() {
  const navigate = useNavigate();
  const { usuario, refrescar } = useAuth();
  const { mostrarAviso } = useUi();

  const diasIniciales = useMemo(() => {
    const guardados = String(usuario?.dias_entreno || '')
      .split(',')
      .map((d) => d.trim().toUpperCase())
      .filter(Boolean);
    return guardados.length ? guardados : ['L', 'M', 'X'];
  }, [usuario]);

  const [paso, setPaso] = useState(() => {
    const p = Number(usuario?.onboarding_paso || 0);
    return Number.isFinite(p) ? Math.max(0, Math.min(3, p)) : 0;
  });
  const [vista, setVista] = useState('pasos');
  const [objetivo, setObjetivo] = useState(usuario?.objetivo || 'Crear constancia');
  const [nivel, setNivel] = useState(
    String(usuario?.nivel_asignado || usuario?.nivel || 'principiante').toLowerCase(),
  );
  const [dias, setDias] = useState(diasIniciales);
  const [hora, setHora] = useState(usuario?.hora_planificada || '18:00');
  const [minutos, setMinutos] = useState(Number(usuario?.minutos_disponibles) || 60);
  const [recordatorio, setRecordatorio] = useState(usuario?.recordatorio !== false);
  const [guardando, setGuardando] = useState(false);

  const diasOrdenados = ordenarLetrasDias(dias);
  const meta = diasOrdenados.length;
  const plan = planDe(nivel);
  const franja = franjaDeHora(hora);
  const diaElegido = DIAS.find((d) => d.letra === diasOrdenados[0])?.nombre || 'lunes';
  const compromiso = `Si es ${diaElegido.toLowerCase()} a las ${hora12(hora)}, entonces voy al gym.`;

  function alternarDia(letra) {
    setDias((actual) => {
      const siguiente = actual.includes(letra)
        ? actual.filter((d) => d !== letra)
        : [...actual, letra];
      return ordenarLetrasDias(siguiente);
    });
  }

  function ajustarMeta(delta) {
    if (delta > 0) {
      const libre = DIAS.find((d) => !dias.includes(d.letra));
      if (libre) setDias(ordenarLetrasDias([...dias, libre.letra]));
    } else if (dias.length > 1) {
      const ultimo = diasOrdenados[diasOrdenados.length - 1];
      setDias(dias.filter((d) => d !== ultimo));
    }
  }

  function seleccionarFranja(f) {
    setHora(f.hora);
  }

  function payloadBase(extra = {}) {
    return {
      objetivo,
      nivel: NIVELES.find((n) => n.clave === nivel)?.nombre || 'Principiante',
      nivel_asignado: nivel,
      meta_semanal: meta,
      dias_entreno: diasOrdenados.join(','),
      hora_planificada: hora,
      identidad: usuario?.identidad || IDENTIDADES[objetivo] || 'Una persona constante',
      franja_horaria: franja,
      minutos_disponibles: minutos,
      recordatorio: recordatorio ? 1 : 0,
      ...extra,
    };
  }

  async function guardarPaso(siguiente) {
    try {
      await api.put('/api/perfil', payloadBase({ onboarding_paso: siguiente }));
    } catch {
      // Guardado en segundo plano: no bloquea el flujo de diseño.
    }
  }

  function avanzar() {
    if (paso === 1 && diasOrdenados.length === 0) {
      mostrarAviso('Elige al menos un día para entrenar.', 'error');
      return;
    }
    const siguiente = Math.min(3, paso + 1);
    setPaso(siguiente);
    guardarPaso(siguiente);
  }

  async function finalizar() {
    setGuardando(true);
    try {
      await api.put(
        '/api/perfil',
        payloadBase({ onboarding_paso: 3, onboarding_completo: 1 }),
      );
      await refrescar();
      setVista('plan');
      mostrarAviso('Tu plan quedó guardado.', 'success');
    } catch (err) {
      mostrarAviso(err.message, 'error');
    } finally {
      setGuardando(false);
    }
  }

  if (vista === 'plan') {
    return (
      <div className="app-shell">
        <div className="app-content flow">
          <SystemBanner />
          <div className="flow__top">
            <Logo size={26} />
            <span className="eyebrow">{plan.etiqueta}</span>
          </div>
          <h1 className="flow__title">TU PLAN ESTÁ LISTO</h1>
          <p className="muted">
            {plan.resumen} Puedes ajustarlo cuando quieras desde tu perfil.
          </p>

          <Card className="plan-card">
            <div className="plan-card__head">
              <span className="level-badge level-badge--accent">{plan.nombre.toUpperCase()}</span>
              <span className="plan-card__weeks">{plan.dias_semana} días / semana</span>
            </div>
            <div className="plan-stats">
              <div>
                <strong>{plan.dias_semana}</strong>
                <span>DÍAS</span>
              </div>
              <div>
                <strong>{plan.duracion_min}</strong>
                <span>SESIÓN</span>
              </div>
              <div>
                <strong>{plan.ejercicios_rango}</strong>
                <span>EJERCICIOS</span>
              </div>
              <div>
                <strong>{plan.series_rango}</strong>
                <span>SERIES</span>
              </div>
            </div>
            <ul className="plan-list">
              {plan.rasgos.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </Card>

          <Card className="plan-week">
            <span className="eyebrow">TU SEMANA</span>
            <p className="small muted mb-8">
              {diasOrdenados.length} sesiones · {hora12(hora)}
            </p>
            <WeekSchedule
              days={DIAS.map((d) => ({
                letra: d.letra,
                es_entreno: diasOrdenados.includes(d.letra),
                rutina: diasOrdenados.includes(d.letra) ? 'Entreno' : null,
              }))}
              compact
            />
          </Card>

          <Button size="lg" onClick={() => navigate('/inicio', { replace: true })}>
            IR A MI INICIO
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="app-content flow">
        <SystemBanner />
        <div className="flow__top">
          <Logo size={26} />
          <span className="tiny muted">PASO {paso + 1} / 4</span>
        </div>
        <div className="flow__progress">
          <span style={{ width: `${((paso + 1) / 4) * 100}%` }} />
        </div>

        {paso === 0 && (
          <section className="flow__step">
            <span className="eyebrow">PASO 01 DE 04</span>
            <h1 className="flow__title">¿QUÉ QUIERES CAMBIAR?</h1>
            <p className="muted mb-16">Elige tu objetivo principal. No tienes que hacerlo todo hoy.</p>

            <div className="choice-list">
              {OBJETIVOS.map((o) => {
                const Icono = ICONOS[o.icono] || IconDumbbell;
                const activo = objetivo === o.clave;
                return (
                  <button
                    type="button"
                    key={o.clave}
                    className={`choice ${activo ? 'choice--active' : ''}`}
                    onClick={() => setObjetivo(o.clave)}
                  >
                    <span className="choice__icon"><Icono width={20} height={20} /></span>
                    <span className="choice__text">{o.clave}</span>
                    <span className="choice__check" aria-hidden="true">{activo ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>

            <div className="section-label"><span>TU PUNTO DE PARTIDA</span></div>
            <div className="choice-list">
              {NIVELES.map((n, idx) => {
                const activo = nivel === n.clave;
                return (
                  <button
                    type="button"
                    key={n.clave}
                    className={`choice choice--stack ${activo ? 'choice--active' : ''}`}
                    onClick={() => setNivel(n.clave)}
                  >
                    <span className="choice__letter">{String.fromCharCode(65 + idx)}</span>
                    <span className="choice__col">
                      <span className="choice__text">{n.nombre}</span>
                      <small className="choice__desc">{NIVELES_DESC[n.clave]}</small>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="tiny muted">No estás seguro? Empieza por A y sube cuando te sientas listo.</p>
          </section>
        )}

        {paso === 1 && (
          <section className="flow__step">
            <span className="eyebrow">PASO 02 DE 04</span>
            <h1 className="flow__title">DISEÑEMOS TU SEMANA</h1>
            <p className="muted mb-16">Tu meta se ajusta a los días que elijas. Flexible, no rígida.</p>

            <Card className="counter-card">
              <button type="button" className="counter-card__btn" aria-label="Quitar un día" onClick={() => ajustarMeta(-1)}>
                −
              </button>
              <div className="counter-card__mid">
                <strong>{String(meta).padStart(2, '0')}</strong>
                <span>DÍAS / SEMANA</span>
              </div>
              <button type="button" className="counter-card__btn" aria-label="Añadir un día" onClick={() => ajustarMeta(1)}>
                +
              </button>
            </Card>

            <div className="section-label"><span>¿QUÉ DÍAS TE QUEDAN MEJOR?</span></div>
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

            <Card className="soft-note mt-16">
              <strong>CONSTANCIA FLEXIBLE</strong>
              <p className="muted mt-8">
                Tienes 1 día de gracia cada semana. Si un día se complica, lo ajustamos sin perder tu progreso.
              </p>
            </Card>
          </section>
        )}

        {paso === 2 && (
          <section className="flow__step">
            <span className="eyebrow">PASO 03 DE 04</span>
            <h1 className="flow__title">¿CUÁNDO ENTRENAS?</h1>
            <p className="muted mb-16">Un horario amable hace que aparecer sea más fácil.</p>

            <div className="section-label"><span>TU FRANJA</span></div>
            <div className="slot-grid">
              {FRANJAS.map((f) => (
                <button
                  type="button"
                  key={f.id}
                  className={`slot ${franja === f.id ? 'slot--active' : ''}`}
                  onClick={() => seleccionarFranja(f)}
                >
                  <span className="slot__title">{f.label}</span>
                  <small className="slot__range">{f.rango}</small>
                </button>
              ))}
            </div>

            <Field label="HORA EXACTA">
              <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
            </Field>

            <div className="section-label"><span>MINUTOS DISPONIBLES</span></div>
            <Segmented options={MINUTOS} value={minutos} onChange={setMinutos} label="Minutos disponibles" />

            <div className="row-between mt-16">
              <div>
                <div className="small" style={{ fontWeight: 600 }}>Recordarme entrenar</div>
                <div className="tiny muted">Sin notificaciones agresivas.</div>
              </div>
              <Toggle checked={recordatorio} onChange={setRecordatorio} label="Recordatorio" />
            </div>

            <Card className="commitment mt-16">
              <span className="eyebrow">MI COMPROMISO</span>
              <p className="commitment__text">“{compromiso}”</p>
            </Card>
          </section>
        )}

        {paso === 3 && (
          <section className="flow__step">
            <span className="eyebrow">PASO 04 DE 04</span>
            <h1 className="flow__title">TU PUNTO DE PARTIDA</h1>
            <p className="muted mb-16">El plan se adapta a tu nivel. Podrás cambiarlo cuando quieras.</p>

            <div className="choice-list">
              {NIVELES.map((n, idx) => {
                const activo = nivel === n.clave;
                return (
                  <button
                    type="button"
                    key={n.clave}
                    className={`choice choice--stack ${activo ? 'choice--active' : ''}`}
                    onClick={() => setNivel(n.clave)}
                  >
                    <span className="choice__letter">{String.fromCharCode(65 + idx)}</span>
                    <span className="choice__col">
                      <span className="choice__text">{n.nombre}</span>
                      <small className="choice__desc">{NIVELES_DESC[n.clave]}</small>
                    </span>
                    <span className="choice__check">{activo ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>

            <div className="section-label"><span>NIVEL</span></div>
            <LevelMeter items={NIVELES} value={NIVELES.findIndex((n) => n.clave === nivel)} />

            <Card className="plan-mini mt-16">
              <div className="row-between">
                <div>
                  <span className="eyebrow">PLAN SUGERIDO</span>
                  <div className="plan-mini__name">{plan.nombre}</div>
                </div>
                <span className="level-badge level-badge--accent">{plan.dias_semana} días</span>
              </div>
              <p className="small muted mt-8">
                {plan.duracion_min} · {plan.ejercicios_rango} ejercicios · {plan.series_rango} series
              </p>
            </Card>
          </section>
        )}

        <div className="flow__actions">
          {paso > 0 ? (
            <Button variant="ghost" onClick={() => setPaso(paso - 1)}>
              ← VOLVER
            </Button>
          ) : (
            <span />
          )}
          {paso < 3 ? (
            <Button onClick={avanzar}>CONTINUAR →</Button>
          ) : (
            <Button onClick={finalizar} disabled={guardando}>
              {guardando ? 'GUARDANDO…' : 'DESCUBRE TU PLAN'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
