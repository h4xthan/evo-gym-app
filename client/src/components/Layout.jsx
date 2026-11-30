import BottomNav from './BottomNav.jsx';
import Logo from './Logo.jsx';
import { SystemBanner } from './SystemBanners.jsx';
import { IconArrowLeft } from './Icons.jsx';

export function AppLayout({ children, nav = true }) {
  return (
    <div className="app-shell">
      <div className={`app-content ${nav ? 'app-content--nav' : ''}`}>
        <SystemBanner />
        {children}
      </div>
      {nav && <BottomNav />}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, right, onBack, showLogo = false }) {
  return (
    <header className="page-header">
      {(showLogo || onBack) && (
        <div className="page-header__top">
          {onBack ? (
            <button type="button" className="icon-btn" onClick={onBack} aria-label="Volver">
              <IconArrowLeft />
            </button>
          ) : (
            <Logo size={24} />
          )}
          {right}
        </div>
      )}
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      {title && <h1 className="h1">{title}</h1>}
      {subtitle && <p className="muted">{subtitle}</p>}
    </header>
  );
}
