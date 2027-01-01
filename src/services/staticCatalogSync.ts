import type {
  AIInsightsBundle,
  DataManifest,
  QuestionnaireSchema,
  RoutineProgram,
  SilviaHistoricalBackup,
} from '../types/models';

export interface StaticCatalogBundle {
  manifest: DataManifest;
  routine: RoutineProgram;
  questionnaire: QuestionnaireSchema;
  aiInsights: AIInsightsBundle;
  historySeed: SilviaHistoricalBackup;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 3500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} en ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchStaticCatalogs(): Promise<StaticCatalogBundle> {
  const manifest = await fetchJsonWithTimeout<DataManifest>('./data/manifest.json');
  const [routine, questionnaire, aiInsights, historySeed] = await Promise.all([
    fetchJsonWithTimeout<RoutineProgram>('./data/routine.json'),
    fetchJsonWithTimeout<QuestionnaireSchema>('./data/questionnaire.json'),
    fetchJsonWithTimeout<AIInsightsBundle>('./data/ai-insights.json'),
    fetchJsonWithTimeout<SilviaHistoricalBackup>('./data/history-seed.json'),
  ]);
  return { manifest, routine, questionnaire, aiInsights, historySeed };
}
