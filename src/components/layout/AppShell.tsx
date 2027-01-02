import React from 'react';
import { BottomNav, type AppRoute } from './BottomNav';
import { InstallBanner } from './InstallBanner';
import { SyncStatusPill } from './SyncStatusPill';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  isOnline: boolean;
  isCloudConnected?: boolean;
  unsyncedSessionsCount: number;
  hasStickyAction?: boolean;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  isOnline,
  isCloudConnected = false,
  unsyncedSessionsCount,
  hasStickyAction = false,
  children,
}) => {
  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-mark">
            <div className="brand-monogram" aria-hidden="true">
              S
            </div>
            <div>
              <div className="brand-name">Silvia</div>
              <div className="brand-place">Conquer FitClub · Gijón</div>
            </div>
          </div>
          <SyncStatusPill
            isOnline={isOnline}
            isCloudConnected={isCloudConnected}
            unsyncedSessionsCount={unsyncedSessionsCount}
            onClick={() => onNavigate(isCloudConnected ? 'perfil' : 'datos')}
          />
        </div>
      </header>
      <main className={`app-main ${hasStickyAction ? 'has-sticky-action' : ''}`}>
        <InstallBanner />
        {children}
      </main>
      <BottomNav activeRoute={activeRoute} onNavigate={onNavigate} />
    </div>
  );
};
