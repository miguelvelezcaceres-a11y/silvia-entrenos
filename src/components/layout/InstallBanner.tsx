import React, { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'silvia-install-banner-dismissed';

export const InstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      setDismissed(true);
      return;
    }

    const ua = window.navigator.userAgent || '';
    const ios = /iPhone|iPad|iPod/i.test(ua);
    const safari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (ios && safari) {
      setIsIosSafari(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (dismissed || (!deferredPrompt && !isIosSafari)) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    setDeferredPrompt(null);
    dismiss();
  };

  return (
    <div id="install-pwa-banner" className="banner info">
      <div className="banner-row">
        <strong style={{ fontSize: 13 }}>
          {isIosSafari
            ? 'Instálala primero en tu iPhone'
            : 'Añadir a tu pantalla de inicio'}
        </strong>
        <button
          id="install-banner-dismiss-btn"
          type="button"
          className="btn-ghost btn-sm"
          onClick={dismiss}
        >
          Cerrar
        </button>
      </div>
      {isIosSafari ? (
        <p style={{ margin: 0 }}>
          Pulsa <strong>Compartir</strong> y elige <strong>“Añadir a pantalla de inicio”</strong>{' '}
          antes de registrar tus sesiones para blindar tus datos offline en el gimnasio.
        </p>
      ) : (
        <div className="banner-row">
          <p style={{ margin: 0 }}>Úsala como app móvil a pantalla completa y sin conexión.</p>
          <button
            id="install-pwa-btn"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleInstall}
          >
            Instalar
          </button>
        </div>
      )}
    </div>
  );
};
