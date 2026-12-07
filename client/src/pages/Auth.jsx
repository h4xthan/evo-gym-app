import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { SystemBanner } from '../components/SystemBanners.jsx';
import { Button, Field, Input } from '../components/ui.jsx';
import { IconArrowLeft, IconEye, IconLock, IconMail } from '../components/Icons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUi } from '../context/UiContext.jsx';

const TITULOS = {
  login: ['BIENVENIDO', 'DE VUELTA'],
  registro: ['CREA TU', 'CUENTA'],
  recuperar: ['RECUPERA', 'TU ACCESO'],
};

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const { autenticado, login, registro, cambiarDemo } = useAuth();
  const { mostrarAviso } = useUi();
  const params = new URLSearchParams(location.search);
  const modoInicial = params.get('modo') === 'registro' ? 'registro' : 'login';
  const [modo, setModo] = useState(modoInicial);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verPassword, setVerPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    if (autenticado) {
      navigate(location.state?.desde || '/inicio', { replace: true });
    }
    // Solo al montar: tras iniciar sesión o registrarse navegamos explícitamente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cambiarModo(nuevo) {
    setModo(nuevo);
    setError('');
    setAviso('');
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setAviso('');

    if (modo === 'recuperar') {
      setAviso(
        `Si ${email.trim()} tiene una cuenta, te enviaremos instrucciones. En esta demo no se envían correos.`,
      );
      return;
    }

    setCargando(true);
    try {
      if (modo === 'login') {
        const usuario = await login(email.trim(), password);
        mostrarAviso(`Hola de nuevo, ${usuario.nombre.split(' ')[0]}.`, 'success');
        navigate(usuario.onboarding_completo ? location.state?.desde || '/inicio' : '/onboarding', {
          replace: true,
        });
      } else {
        await registro({
          nombre: nombre.trim(),
          email: email.trim(),
          password,
        });
        mostrarAviso('Tu cuenta está lista. Vamos a conocerte.', 'success');
        navigate('/onboarding', { replace: true });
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

  const [linea1, linea2] = TITULOS[modo];

  return (
    <div className="app-shell auth-page">
      <div className="app-content auth-shell">
        <SystemBanner />
        <div className="auth-top">
          <button type="button" className="icon-btn" aria-label="Volver" onClick={() => navigate('/')}>
            <IconArrowLeft />
          </button>
          <Logo size={28} />
          <span className="auth-top__spacer" />
        </div>

        <header className="auth-head">
          <span className="eyebrow">{modo === 'registro' ? 'EMPIEZA POR TI' : 'EVO · FITNESS & HÁBITOS'}</span>
          <h1 className="auth-title">
            {linea1}
            <br />
            {linea2}
          </h1>
          <p className="muted">
            {modo === 'login'
              ? 'Tu constancia te está esperando.'
              : modo === 'registro'
                ? 'Solo necesitas un correo para empezar.'
                : 'Escribe tu correo y te ayudamos a volver.'}
          </p>
        </header>

        <form className="auth-form" onSubmit={onSubmit}>
          {modo === 'registro' && (
            <Field label="NOMBRE">
              <div className="input-wrap">
                <span className="input-wrap__icon"><IconMail width={18} height={18} /></span>
                <Input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="¿Cómo te llamas?"
                  autoComplete="name"
                  required
                />
              </div>
            </Field>
          )}

          <Field label="CORREO">
            <div className="input-wrap">
              <span className="input-wrap__icon"><IconMail width={18} height={18} /></span>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                autoComplete="email"
                required
              />
            </div>
          </Field>

          {modo !== 'recuperar' && (
            <Field label="CONTRASEÑA">
              <div className="input-wrap">
                <span className="input-wrap__icon"><IconLock width={18} height={18} /></span>
                <Input
                  type={verPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="input-wrap__action"
                  aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setVerPassword(!verPassword)}
                >
                  <IconEye width={18} height={18} />
                </button>
              </div>
            </Field>
          )}

          {modo === 'login' && (
            <div className="auth-row">
              <button type="button" className="link-inline" onClick={() => cambiarModo('recuperar')}>
                ¿Olvidaste tu contraseña?
              </button>
            </div>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}
          {aviso && <p className="form-note" role="status">{aviso}</p>}

          <Button type="submit" size="lg" disabled={cargando}>
            {cargando
              ? '...'
              : modo === 'login'
                ? 'INICIAR SESIÓN'
                : modo === 'registro'
                  ? 'CREAR CUENTA'
                  : 'ENVIAR INSTRUCCIONES'}
          </Button>

          <div className="center mt-12">
            {modo === 'recuperar' ? (
              <button type="button" className="link-inline" onClick={() => cambiarModo('login')}>
                Volver a iniciar sesión
              </button>
            ) : (
              <button
                type="button"
                className="link-inline"
                onClick={() => cambiarModo(modo === 'login' ? 'registro' : 'login')}
              >
                {modo === 'login' ? 'Crear una cuenta nueva' : 'Ya tengo cuenta'}
              </button>
            )}
          </div>
        </form>

        <div className="auth-demo">
          <span className="auth-demo__label">DEMO</span>
          <div className="auth-demo__row">
            <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('constante')}>Alex</Button>
            <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('enfriandose')}>Luis</Button>
            <Button variant="secondary" size="sm" disabled={cargando} onClick={() => demo('ausente')}>Sofía</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
