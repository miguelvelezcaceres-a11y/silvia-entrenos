import React from 'react';
import { IconChart, IconRoutine, IconSun, IconUser } from '../ui/Icons';

export type AppRoute = 'hoy' | 'rutina' | 'graficas' | 'perfil' | 'cuestionario' | 'datos';

interface BottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeRoute, onNavigate }) => {
  const isProfileSection =
    activeRoute === 'perfil' || activeRoute === 'cuestionario' || activeRoute === 'datos';

  const items: Array<{
    route: AppRoute;
    id: string;
    label: string;
    active: boolean;
    icon: React.ReactNode;
  }> = [
    {
      route: 'hoy',
      id: 'nav-tab-hoy',
      label: 'Inicio',
      active: activeRoute === 'hoy',
      icon: <IconSun size={24} />,
    },
    {
      route: 'rutina',
      id: 'nav-tab-rutina',
      label: 'Rutina',
      active: activeRoute === 'rutina',
      icon: <IconRoutine size={24} />,
    },
    {
      route: 'graficas',
      id: 'nav-tab-graficas',
      label: 'Progreso',
      active: activeRoute === 'graficas',
      icon: <IconChart size={24} />,
    },
    {
      route: 'perfil',
      id: 'nav-tab-perfil',
      label: 'Perfil',
      active: isProfileSection,
      icon: <IconUser size={24} />,
    },
  ];

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <div className="bottom-nav-inner">
        {items.map((item) => (
          <a
            key={item.route}
            id={item.id}
            href={`#/${item.route}`}
            className={`nav-item ${item.active ? 'active' : ''}`}
            aria-current={item.active ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.route);
            }}
          >
            {item.icon}
            <span>{item.label}</span>
            <span className="nav-gold-dot" aria-hidden="true" />
          </a>
        ))}
      </div>
    </nav>
  );
};
