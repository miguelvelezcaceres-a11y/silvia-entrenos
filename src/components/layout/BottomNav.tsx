import React from 'react';

export type AppRoute = 'hoy' | 'rutina' | 'graficas' | 'cuestionario' | 'datos';

interface BottomNavProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeRoute, onNavigate }) => {
  const items: Array<{ route: AppRoute; label: string; icon: React.ReactNode }> = [
    {
      route: 'hoy',
      label: 'Hoy',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 6.5h11M6.5 17.5h11M4 10v4M20 10v4M8 8v8M16 8v8" />
        </svg>
      ),
    },
    {
      route: 'rutina',
      label: 'Rutina',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M8 9h8M8 13h8M8 17h5" />
        </svg>
      ),
    },
    {
      route: 'graficas',
      label: 'Gráficas',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19h16M7 15l4-5 3 3 4-6" />
        </svg>
      ),
    },
    {
      route: 'cuestionario',
      label: 'Test',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 11l3 3 8-8" />
          <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
        </svg>
      ),
    },
    {
      route: 'datos',
      label: 'Datos',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="5" rx="8" ry="3" />
          <path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
          <path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6" />
        </svg>
      ),
    },
  ];

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      <div className="bottom-nav-inner">
        {items.map((item) => (
          <a
            key={item.route}
            id={`nav-tab-${item.route}`}
            href={`#/${item.route}`}
            className={`nav-item ${activeRoute === item.route ? 'active' : ''}`}
            aria-current={activeRoute === item.route ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(item.route);
            }}
          >
            {item.icon}
            <span>{item.label}</span>
          </a>
        ))}
      </div>
    </nav>
  );
};
