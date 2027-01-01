import fs from 'node:fs';
import path from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { clearEmergencySnapshot } from '../../src/db/emergencySnapshot';
import { resetDbConnectionForTests } from '../../src/db/indexedDb';

function readPublicJson(file: string) {
  return JSON.parse(
    fs.readFileSync(path.resolve(__dirname, `../../public/data/${file}`), 'utf8')
  );
}

describe('App integration flows', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    clearEmergencySnapshot();
    await resetDbConnectionForTests();
    window.location.hash = '#/hoy';

    const map: Record<string, unknown> = {
      './data/manifest.json': readPublicJson('manifest.json'),
      './data/routine.json': readPublicJson('routine.json'),
      './data/questionnaire.json': readPublicJson('questionnaire.json'),
      './data/ai-insights.json': readPublicJson('ai-insights.json'),
      './data/history-seed.json': readPublicJson('history-seed.json'),
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => ({
        ok: true,
        status: 200,
        json: async () => map[url],
      }))
    );
  });

  it('completes onboarding test, starts workout, logs Spanish comma weight, and renders progression chart', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Hola, Silvia' })).toBeInTheDocument();
    });

    // Navegar al test inicial
    await user.click(document.querySelector('#open-onboarding-cta')!);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Test Inicial de Silvia' })).toBeInTheDocument();
    });

    await user.click(document.querySelector('#questionnaire-submit-btn')!);
    await waitFor(() => {
      expect(document.querySelector('#profile-adaptations-summary')).toBeInTheDocument();
    });

    // Volver a Inicio, iniciar sesión y registrar peso con coma decimal
    await user.click(document.querySelector('#nav-tab-hoy')!);
    await user.click(document.querySelector('#start-workout-btn')!);

    const wInput = document.querySelector('#set-weight-sentadilla-hack-maquina-1') as HTMLInputElement;
    await user.clear(wInput);
    await user.type(wInput, '42,5');
    await user.click(document.querySelector('#set-complete-sentadilla-hack-maquina-1')!);
    await user.click(document.querySelector('#finish-workout-btn')!);

    await waitFor(() => {
      expect(document.querySelector('#workout-saved-banner')).toBeInTheDocument();
    });

    // Ir a Progreso y verificar punto en SVG y tabla resumen
    await user.click(document.querySelector('#nav-tab-graficas')!);
    await waitFor(() => {
      expect(document.querySelector('svg[data-chart-id="live-progression-chart"]')).toBeInTheDocument();
      expect(document.querySelector('#live-chart-summary-table')?.textContent).toContain('42,5 kg');
    });

    // Abrir sub-pestaña Análisis IA
    await user.click(document.querySelector('#graficas-subtab-ai')!);
    await waitFor(() => {
      expect(document.querySelector('#ai-insights-summary-card')).toBeInTheDocument();
      expect(document.querySelector('svg[data-chart-id="ai-chart-weekly-target-budget"]')).toBeInTheDocument();
    });

    // Abrir Perfil y activar modo oscuro
    await user.click(document.querySelector('#nav-tab-perfil')!);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Silvia' })).toBeInTheDocument();
    });
    await user.click(document.querySelector('#toggle-dark-mode')!);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
