import type { AppDatabaseState } from '../types/models';
import { buildBackupPayload } from './exportImportService';

const WEBHOOK_KEY = 'silvia-entrenos-apps-script-url';

export function getSavedWebhookUrl(): string {
  try {
    return window.localStorage.getItem(WEBHOOK_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveWebhookUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      window.localStorage.removeItem(WEBHOOK_KEY);
    } else {
      window.localStorage.setItem(WEBHOOK_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function pushBackupToWebhook(
  webhookUrl: string,
  state: AppDatabaseState
): Promise<{ ok: boolean; messageEs: string }> {
  const cleanUrl = webhookUrl.trim();
  if (!cleanUrl || !/^https:\/\//i.test(cleanUrl)) {
    return {
      ok: false,
      messageEs: 'Introduce una URL HTTPS válida de Google Apps Script antes de sincronizar.',
    };
  }

  try {
    const payload = buildBackupPayload(state);
    const res = await fetch(cleanUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        ok: false,
        messageEs: `El servidor respondió HTTP ${res.status}. Revisa los permisos del script.`,
      };
    }
    return {
      ok: true,
      messageEs: 'Copia enviada correctamente a tu hoja de Google Drive.',
    };
  } catch {
    return {
      ok: false,
      messageEs:
        'No se pudo conectar con la URL de sincronización. Comprueba conexión o usa "Compartir copia".',
    };
  }
}
