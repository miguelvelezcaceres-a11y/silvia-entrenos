import {
  SCHEMA_VERSION,
  type AIInsightsBundle,
  type AppDatabaseState,
  type SilviaHistoricalBackup,
} from '../types/models';

export function buildBackupPayload(state: AppDatabaseState): SilviaHistoricalBackup {
  return {
    schemaVersion: SCHEMA_VERSION,
    athleteId: 'silvia',
    exportedAt: new Date().toISOString(),
    deviceId: state.deviceId,
    athleteProfile: state.athleteProfile,
    questionnaireSubmissions: state.questionnaireSubmissions,
    workoutSessions: state.workoutSessions,
    dailyCheckIns: state.dailyCheckIns,
    machineSettings: state.machineSettings,
    customAiInsights: state.customAiInsights,
  };
}

function escapeCsv(val: unknown): string {
  const str = val === undefined || val === null ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSetsCsv(state: AppDatabaseState): string {
  const headers = [
    'fecha',
    'dia_codigo',
    'session_id',
    'orden',
    'exercise_id',
    'ejercicio',
    'num_serie',
    'tipo_serie',
    'peso_kg',
    'reps',
    'rir',
    'e1rm_ajustado_kg',
    'es_pr',
    'rpe_sesion',
    'sensacion_sesion',
    'nota_serie',
  ];
  const rows: string[] = [headers.join(',')];
  for (const session of state.workoutSessions) {
    for (const set of session.sets) {
      rows.push(
        [
          session.date,
          session.dayCode,
          session.id,
          set.slotOrder,
          set.exerciseId,
          set.exerciseNameSnapshot,
          set.setNumber,
          set.setType,
          set.weightKg,
          set.reps,
          set.rir,
          set.estimated1RmKg ?? '',
          set.isPr ? 'si' : 'no',
          session.sessionRpe ?? '',
          session.overallFeeling ?? '',
          set.note ?? '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
  }
  return rows.join('\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareBackupFile(
  state: AppDatabaseState
): Promise<'shared' | 'downloaded'> {
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `silvia-historico-${dateTag}.json`;
  const json = JSON.stringify(buildBackupPayload(state), null, 2);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([json], filename, { type: 'application/json' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Copia histórica — Silvia Entreno',
          text: 'Respaldo completo de entrenamientos, test inicial y feedback diario para Google Drive.',
          files: [file],
        });
        return 'shared';
      }
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  triggerDownload(filename, json, 'application/json;charset=utf-8');
  return 'downloaded';
}

export function validateBackupJson(rawText: string):
  | { ok: true; data: SilviaHistoricalBackup }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'El archivo no tiene formato JSON válido. Tus datos actuales no se han modificado.',
    };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Estructura inválida: se esperaba un objeto de respaldo.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION || obj.athleteId !== 'silvia') {
    return {
      ok: false,
      error: 'Versión o formato de respaldo no compatible con Silvia Entreno v1.0.',
    };
  }
  if (
    !Array.isArray(obj.workoutSessions) ||
    !Array.isArray(obj.dailyCheckIns) ||
    !Array.isArray(obj.questionnaireSubmissions)
  ) {
    return {
      ok: false,
      error: 'Faltan colecciones requeridas (sesiones, check-ins o cuestionario).',
    };
  }
  return { ok: true, data: parsed as SilviaHistoricalBackup };
}

export function validateAiInsightsJson(rawText: string):
  | { ok: true; data: AIInsightsBundle }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: 'JSON de análisis inválido. Comprueba la sintaxis antes de importarlo.',
    };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Estructura de análisis inválida.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (
    obj.schemaVersion !== SCHEMA_VERSION ||
    typeof obj.executiveSummary !== 'string' ||
    !Array.isArray(obj.charts)
  ) {
    return {
      ok: false,
      error:
        'El paquete de gráficas IA no cumple el contrato v1.0 (requiere schemaVersion, executiveSummary y charts).',
    };
  }
  for (const ch of obj.charts) {
    const c = ch as Record<string, unknown>;
    if (!c || typeof c.id !== 'string' || typeof c.title !== 'string' || !c.dataSource) {
      return {
        ok: false,
        error: 'Una de las gráficas declarativas no tiene id, título o dataSource válido.',
      };
    }
  }
  return { ok: true, data: parsed as AIInsightsBundle };
}

const TRANSFER_PREFIX = 'SILVIA1:';

export function encodeTransferCode(backup: SilviaHistoricalBackup): string {
  const json = JSON.stringify(backup);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${TRANSFER_PREFIX}${b64}`;
}

export function decodeTransferCode(code: string):
  | { ok: true; data: SilviaHistoricalBackup }
  | { ok: false; error: string } {
  const trimmed = code.trim();
  if (!trimmed.startsWith(TRANSFER_PREFIX)) {
    return {
      ok: false,
      error: 'Código de traspaso inválido (debe empezar por SILVIA1:).',
    };
  }
  try {
    const b64 = trimmed.slice(TRANSFER_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const text = new TextDecoder().decode(bytes);
    return validateBackupJson(text);
  } catch {
    return {
      ok: false,
      error: 'No se pudo leer el código de traspaso. Asegúrate de copiarlo completo.',
    };
  }
}
