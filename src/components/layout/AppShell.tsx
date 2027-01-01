import React from 'react';
import { BottomNav, type AppRoute } from './BottomNav';
import { InstallBanner } from './InstallBanner';
import { SyncStatusPill } from './SyncStatusPill';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isOnline: boolean;
  unsyncedSessionsCount: number;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  isOnline,
  unsyncedSessionsCount,
  children,
}) => {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-mark">
            <div className="brand-badge" aria-hidden="true">
              S
            </div>
            <div>
              <div className="brand-title">Silvia · Entreno</div>
              <div className="brand-subtitle">Conker · Rutina 4 días</div>
            </div>
          </div>
          <SyncStatusPill
            isOnline={isOnline}
            unsyncedSessionsCount={unsyncedSessionsCount}
            onClick={() => onNavigate('datos')}
          />
        </div>
      </header>
      <main className="app-main">
        <InstallBanner />
        {children}
      </main>
      <BottomNav activeRoute={activeRoute} onNavigate={onNavigate} />
    </div>
  );
};
