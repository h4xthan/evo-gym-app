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
        <Logo size={34} />
      </div>

      <div className="welcome__hero">
        <p className="welcome__kicker">EVO</p>
        <h1>
          EVOLUCIONA
          <br />A TU RITMO
        </h1>
      </div>

      <div className="welcome__card">
        <ul className="welcome__list">
          <li><span className="dot" /> Racha flexible</li>
          <li><span className="dot" /> Progreso visible</li>
          <li><span className="dot" /> Vuelve sin culpa</li>
        </ul>
        <span className="welcome__check" aria-hidden="true"><IconCheck /></span>
      </div>

      <div className="welcome__actions">
        <Button size="lg" onClick={() => navigate('/onboarding')}>EMPEZAR</Button>
        <Button size="lg" variant="secondary" onClick={() => navigate('/entrar')}>YA TENGO CUENTA</Button>
      </div>
    </div>
  );
}
