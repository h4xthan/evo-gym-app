import { NavLink } from 'react-router-dom';
import { IconBars, IconHome, IconList, IconPlus, IconUser } from './Icons.jsx';

const items = [
  { to: '/inicio', label: 'Inicio', Icon: IconHome },
  { to: '/rutinas', label: 'Rutinas', Icon: IconList },
  { to: '/entrenar', label: 'Entrenar', central: true },
  { to: '/progreso', label: 'Progreso', Icon: IconBars },
  { to: '/perfil', label: 'Perfil', Icon: IconUser },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {items.map((item) => {
        if (item.central) {
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item nav-item--central ${isActive ? 'nav-item--active' : ''}`}
            >
              <span className="nav-center">
                <IconPlus />
              </span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          );
        }
        const { Icon } = item;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}
          >
            <Icon />
            <span className="nav-label">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
