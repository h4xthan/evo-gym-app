import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { SystemBanner } from '../components/SystemBanners.jsx';
import { Button, Field, Input } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';
import { api } from '../lib/api.js';
import { ordenarLetrasDias } from '../lib/format.js';

function leerBorrador() {
  try {
    return JSON.parse(localStorage.getItem('evo-onboarding') || 'null');
  } catch {
    return null;
  }
}

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { autenticado, login, registro, cambiarDemo } = useAuth();
  const { mostrarAviso } = useUi();
  const [modo, setModo] = useState(location.state?.modo || 'login');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (autenticado) {
      navigate(location.state?.desde || '/inicio', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autenticado]);

  async function aplicarBorrador() {
    const borrador = leerBorrador();
    if (!borrador) return false;
    const dias = Array.isArray(borrador.dias)
      ? ordenarLetrasDias(borrador.dias)
      : [];
    if (!dias.length) return false;
    try {
      await api.put('/api/perfil', {
        objetivo: borrador.objetivo,
        nivel: borrador.nivel,
        meta_semanal: borrador.meta,
        dias_entreno: dias.join(','),
        hora_planificada: borrador.hora,
        identidad: borrador.identidad,
      });
      localStorage.removeItem('evo-onboarding');
      return true;
    } catch {
      return false;
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setCargando(true);
    try {
      if (modo === 'login') {
        const usuario = await login(email.trim(), password);
        const conBorrador = await aplicarBorrador();
        mostrarAviso(
          conBorrador
            ? `Hola de nuevo, ${usuario.nombre.split(' ')[0]}. Tu plan quedó aplicado.`
            : `Hola de nuevo, ${usuario.nombre.split(' ')[0]}.`,
          'success',
        );
        navigate(conBorrador ? '/inicio' : location.state?.desde || '/inicio', {
          replace: true,
        });
      } else {
        const usuario = await registro({
          nombre: nombre.trim(),
          email: email.trim(),
          password,
        });
        const conBorrador = await aplicarBorrador();
        mostrarAviso('Tu cuenta está lista.', 'success');
        navigate(conBorrador ? '/inicio' : '/onboarding', { replace: true });
      }
    } catch (err) {
      setError(err.message);
      mostrarAviso(err.message, 'error');
    } finally {
      setCargando(false);
    }
  }

  async function demo(perfil) {
    setError('');
    setCargando(true);
    try {
      const data = await cambiarDemo(perfil);
      mostrarAviso(`Perfil demo: ${data.usuario.nombre}.`, 'success');
      navigate('/inicio', { replace: true });
    } catch (err) {
      setError(err.message);
      mostrarAviso(err.message, 'error');
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="app-shell">
      <div className="app-content" style={{ paddingTop: 'calc(34px + var(--safe-top))' }}>
        <SystemBanner />
        <Logo size={28} />
        <div className="page-header" style={{ marginTop: 30 }}>
          <span className="eyebrow">TU CUENTA · EVO</span>
          <h1 className="h1">{modo === 'login' ? 'BIENVENIDO DE VUELTA' : 'CREA TU CUENTA'}</h1>
          <p className="muted">
            {modo === 'login'
              ? 'Entra para retomar tu constancia de esta semana.'
              : 'Un lugar para entrenar sin presión y volver cuando lo necesites.'}
          </p>
        </div>

        <form className="card" onSubmit={onSubmit}>
          {modo === 'registro' && (
            <Field label="TU NOMBRE">
              <Input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Alex Rivera"
                autoComplete="name"
                required
              />
            </Field>
          )}
          <Field label="CORREO">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@evo.app"
              autoComplete="email"
              required
            />
          </Field>
          <Field label="CONTRASEÑA" hint={modo === 'registro' ? 'Mínimo 8 caracteres.' : undefined}>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
              minLength={8}
              required
            />
          </Field>
          {error && (
            <p className="small mb-12" role="alert" style={{ color: 'var(--evo-green-40)' }}>
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={cargando}>
            {cargando ? 'UN MOMENTO…' : modo === 'login' ? 'ENTRAR' : 'CREAR CUENTA'}
          </Button>
          <div className="center mt-12">
            <button
              type="button"
              className="btn btn--text"
              onClick={() => {
                setModo(modo === 'login' ? 'registro' : 'login');
                setError('');
              }}
            >
              {modo === 'login' ? '¿Aún no tienes cuenta? Crear una' : 'Ya tengo cuenta · Entrar'}
            </button>
          </div>
        </form>

        <div className="section-label">
          <span>DEMO RÁPIDA</span>
          <span>USUARIOS SEMBRADOS</span>
        </div>
        <div className="grid-3">
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('constante')}>
            Constante
          </Button>
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('enfriandose')}>
            Enfriándose
          </Button>
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('ausente')}>
            Ausente
          </Button>
        </div>
        <p className="account-note">
          Cuenta principal de la demo: <strong>alex@evo.app</strong> · <strong>Demo1234!</strong>
        </p>
      </div>
    </div>
  );
}
