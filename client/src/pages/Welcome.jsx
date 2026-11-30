import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { SystemBanner } from '../components/SystemBanners.jsx';
import { Button } from '../components/ui.jsx';
import { IconCheck } from '../components/Icons.jsx';

export default function Welcome() {
  const navigate = useNavigate();

  return (
    <div className="welcome">
      <SystemBanner />
      <div className="welcome__brand">
        <Logo size={32} />
        <span className="welcome__tagline">EVO / FITNESS &amp; HÁBITOS</span>
      </div>

      <h1>
        EVOLUCIONA
        <br />A TU RITMO
      </h1>
      <p className="welcome__sub">
        Registra tu entrenamiento, sigue tu progreso y construye hábitos que duren.
      </p>

      <div className="welcome__card">
        <span className="eyebrow">CONSTANCIA SIN PRESIÓN</span>
        <h2>
          CADA PASO
          <br />
          CUENTA.
        </h2>
        <span className="welcome__check">
          <IconCheck />
        </span>
        <ul className="welcome__list">
          <li>
            <span className="dot" /> Racha flexible
          </li>
          <li>
            <span className="dot" /> Progreso visible
          </li>
          <li>
            <span className="dot" /> Plan de regreso
          </li>
        </ul>
      </div>

      <div className="welcome__actions">
        <Button size="lg" onClick={() => navigate('/onboarding')}>
          EMPEZAR
        </Button>
        <Button size="lg" variant="secondary" onClick={() => navigate('/entrar')}>
          YA TENGO CUENTA
        </Button>
      </div>

      <div className="welcome__dots" aria-hidden="true">
        <span className="dot-nav dot-nav--active" />
        <span className="dot-nav" />
        <span className="dot-nav" />
      </div>
    </div>
  );
}
