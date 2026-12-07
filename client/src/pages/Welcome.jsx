import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo.jsx';
import { SystemBanner } from '../components/SystemBanners.jsx';
import { Button } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const CTA_PRINCIPAL = 'EMPEZAR';
const HERO_IMG = '/img/welcome-hero.webp';

export default function Welcome() {
  const navigate = useNavigate();
  const { autenticado, usuario } = useAuth();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (autenticado) {
      navigate(usuario?.onboarding_completo ? '/inicio' : '/onboarding', { replace: true });
    }
  }, [autenticado, usuario, navigate]);

  return (
    <div className="wv">
      <section className="wv__hero">
        {!imgError && (
          <img
            className="wv__img"
            src={HERO_IMG}
            alt=""
            onError={() => setImgError(true)}
          />
        )}
        {imgError && (
          <div className="wv__fallback" aria-hidden="true">
            <span>//</span>
          </div>
        )}
        <div className="wv__scrim-top" aria-hidden="true" />
        <div className="wv__fade" aria-hidden="true" />

        <div className="wv__top">
          <Logo size={26} />
        </div>

      </section>

      <section className="wv__content">
        <SystemBanner />
        <span className="wv__eyebrow">EVO / FITNESS &amp; HÁBITOS</span>
        <h1 className="wv__title">
          EVOLUCIONA
          <br />
          A TU RITMO
        </h1>
        <p className="wv__sub">
          Registra tu entrenamiento, sigue tu progreso y construye hábitos que duren.
        </p>
      </section>

      <section className="wv__actions">
        <Button size="lg" onClick={() => navigate('/entrar?modo=registro')}>
          {CTA_PRINCIPAL}
        </Button>
        <Button size="lg" variant="secondary" onClick={() => navigate('/entrar')}>
          YA TENGO CUENTA
        </Button>
      </section>
    </div>
  );
}
