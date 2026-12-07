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
      <div className="app-content auth-shell" style={{ paddingTop: 'calc(28px + var(--safe-top))' }}>
        <SystemBanner />
        <div className="auth-top">
          <Logo size={28} />
          <button type="button" className="link-btn" onClick={() => navigate('/')}>Inicio</button>
        </div>

        <div className="page-header" style={{ marginTop: 10 }}>
          <h1 className="auth-title">{modo === 'login' ? 'Entrar' : 'Crear cuenta'}</h1>
          <p className="muted">{modo === 'login' ? 'Continúa tu ritmo.' : 'Empieza simple.'}</p>
        </div>

        <form className="card" onSubmit={onSubmit}>
          {modo === 'registro' && (
            <Field label="NOMBRE">
              <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Tu nombre" autoComplete="name" required />
            </Field>
          )}
          <Field label="CORREO">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" autoComplete="email" required />
          </Field>
          <Field label="CONTRASEÑA">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete={modo === 'login' ? 'current-password' : 'new-password'} minLength={8} required />
          </Field>
          {error && <p className="small mb-12" role="alert" style={{ color: 'var(--danger)' }}>{error}</p>}
          <Button type="submit" size="lg" disabled={cargando}>
            {cargando ? '...' : modo === 'login' ? 'ENTRAR' : 'CREAR CUENTA'}
          </Button>
          <div className="center mt-12">
            <button type="button" className="btn btn--text" onClick={() => { setModo(modo === 'login' ? 'registro' : 'login'); setError(''); }}>
              {modo === 'login' ? 'Crear cuenta' : 'Ya tengo cuenta'}
            </button>
          </div>
        </form>

        <div className="divider"><span>demo rápida</span></div>
        <div className="grid-3">
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('constante')}>Alex</Button>
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('enfriandose')}>Luis</Button>
          <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('ausente')}>Sofía</Button>
        </div>
      </div>
    </div>
  );
}
