import React from 'react';
import {
  IconBell,
  IconChevronRight,
  IconClipboard,
  IconDatabase,
  IconLeaf,
  IconMoon,
} from '../ui/Icons';

interface ProfileViewProps {
  darkMode: boolean;
  remindersEnabled: boolean;
  sessionsCount: number;
  hasTestCompleted: boolean;
  gymBranch: string;
  cloudConfigured: boolean;
  cloudUserEmail: string | null;
  cloudSyncBusy: boolean;
  cloudError: string | null;
  cloudNeedsExternalBrowser?: boolean;
  onSignInCloud: () => void;
  onSignOutCloud: () => void;
  onToggleDarkMode: () => void;
  onToggleReminders: () => void;
  onOpenTest: () => void;
  onOpenData: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  darkMode,
  remindersEnabled,
  sessionsCount,
  hasTestCompleted,
  gymBranch,
  cloudConfigured,
  cloudUserEmail,
  cloudSyncBusy,
  cloudError,
  cloudNeedsExternalBrowser = false,
  onSignInCloud,
  onSignOutCloud,
  onToggleDarkMode,
  onToggleReminders,
  onOpenTest,
  onOpenData,
}) => {
  const isEmbedded = typeof window !== 'undefined' && window.self !== window.top;
  const standaloneHref =
    typeof window !== 'undefined'
      ? window.location.href.replace('://127.0.0.1', '://localhost')
      : '#';

  return (
    <section className="view-stack" aria-labelledby="profile-heading">
      <div
        className="card"
        style={{ alignItems: 'center', textAlign: 'center', paddingTop: 28, paddingBottom: 24 }}
      >
        <div className="profile-avatar-ring" aria-hidden="true">
          <div className="profile-avatar-inner">S</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 id="profile-heading" className="page-title" style={{ fontSize: 28 }}>
            Silvia
          </h1>
          <p className="card-subtitle">
            {gymBranch || 'Conquer FitClub · Gijón'}
          </p>
        </div>
        <div className="row-gap" style={{ justifyContent: 'center' }}>
          <span className="badge">{sessionsCount} sesiones registradas</span>
          {cloudUserEmail && <span className="badge badge-sage">En la nube</span>}
        </div>
      </div>

      {cloudConfigured && (
        <div className="card" id="cloud-sync-card">
          <div className="row-between">
            <div>
              <h2 className="card-title">Sincronización en la nube</h2>
              <p className="card-subtitle">
                {cloudUserEmail
                  ? `Conectada como ${cloudUserEmail}. Tus entrenos, test y preferencias se sincronizan automáticamente entre todos tus dispositivos.`
                  : 'Conecta tu cuenta de Google una vez para ver exactamente la misma app y tus datos en cualquier móvil u ordenador.'}
              </p>
            </div>
          </div>
          {cloudError && (
            <div className="banner danger" role="alert">
              <span>{cloudError}</span>
              {(cloudNeedsExternalBrowser || isEmbedded) && (
                <a
                  href={standaloneHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ textDecoration: 'none', alignSelf: 'flex-start' }}
                >
                  Abrir en el navegador para conectar
                </a>
              )}
            </div>
          )}
          {cloudUserEmail ? (
            <button
              id="cloud-signout-btn"
              type="button"
              className="btn-ghost"
              style={{ alignSelf: 'flex-start', paddingLeft: 0 }}
              onClick={onSignOutCloud}
            >
              Cerrar sesión en la nube
            </button>
          ) : (
            <button
              id="cloud-signin-btn"
              type="button"
              className="btn btn-primary btn-full"
              disabled={cloudSyncBusy}
              onClick={onSignInCloud}
            >
              {cloudSyncBusy ? 'Conectando...' : 'Conectar con Google'}
            </button>
          )}
        </div>
      )}

      <div className="micro-label" style={{ paddingLeft: 4 }}>
        Preferencias
      </div>

      <div className="settings-row">
        <div className="settings-row-left">
          <div className="icon-circle gold">
            <IconMoon size={20} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Modo oscuro</div>
            <div className="card-subtitle">Tonos cacao cálidos para la noche</div>
          </div>
        </div>
        <button
          id="toggle-dark-mode"
          type="button"
          role="switch"
          aria-checked={darkMode}
          aria-label="Activar modo oscuro"
          className={`toggle-switch ${darkMode ? 'on' : ''}`}
          onClick={onToggleDarkMode}
        >
          <span className="toggle-thumb" />
        </button>
      </div>

      <div className="settings-row">
        <div className="settings-row-left">
          <div className="icon-circle sage">
            <IconBell size={20} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Recordatorios suaves</div>
            <div className="card-subtitle">Avisos de check-in y copia semanal</div>
          </div>
        </div>
        <button
          id="toggle-reminders"
          type="button"
          role="switch"
          aria-checked={remindersEnabled}
          aria-label="Activar recordatorios suaves"
          className={`toggle-switch ${remindersEnabled ? 'on' : ''}`}
          onClick={onToggleReminders}
        >
          <span className="toggle-thumb" />
        </button>
      </div>

      <div className="micro-label" style={{ paddingLeft: 4, marginTop: 4 }}>
        Tu espacio
      </div>

      <button
        id="open-test-from-profile"
        type="button"
        className="settings-row"
        onClick={onOpenTest}
      >
        <div className="settings-row-left">
          <div className="icon-circle accent">
            <IconClipboard size={20} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Test inicial y preferencias</div>
            <div className="card-subtitle">
              {hasTestCompleted ? 'Completado · Puedes editarlo' : 'Pendiente · 4 minutos'}
            </div>
          </div>
        </div>
        <span style={{ color: 'var(--taupe)' }}>
          <IconChevronRight size={20} />
        </span>
      </button>

      <button
        id="open-data-from-profile"
        type="button"
        className="settings-row"
        onClick={onOpenData}
      >
        <div className="settings-row-left">
          <div className="icon-circle sea">
            <IconDatabase size={20} />
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Histórico y copias Drive</div>
            <div className="card-subtitle">Exportar, compartir o restaurar datos</div>
          </div>
        </div>
        <span style={{ color: 'var(--taupe)' }}>
          <IconChevronRight size={20} />
        </span>
      </button>

      <div className="card" style={{ gap: 14 }}>
        <div className="row-gap">
          <div className="icon-circle sage">
            <IconLeaf size={20} />
          </div>
          <div>
            <h2 className="card-title">Hoy toca descansar</h2>
            <p className="card-subtitle">El progreso también ocurre cuando recuperas.</p>
          </div>
        </div>
        <div className="photo-banner" style={{ minHeight: 168 }}>
          <img
            src="./images/rest-coffee.jpg"
            alt="Taza de café y libro abierto sobre lino crema en luz cálida"
          />
          <div className="photo-banner-scrim" />
          <div className="photo-banner-text">
            <div className="photo-banner-title">Con calma</div>
            <div className="photo-banner-sub">Un paseo junto al mar, lectura y buen descanso.</div>
          </div>
        </div>
      </div>

      <div className="card-flat">
        <div className="micro-label">Conquer FitClub · Gijón</div>
        <p className="card-subtitle">
          Calle Antonio Gaudí y Cornet, 23 (Polígono de Roces). Abierto todos los días: L–V
          6:00–00:00, sábados 8:00–23:00 y domingos 10:00–20:00. Maquinaria Hammer Strength,
          Nautilus, Fitland, Matrix, Hoist y Gymleco.
        </p>
      </div>
    </section>
  );
};
