import React, { useCallback, useEffect, useState } from 'react';
import { ChartsView } from './components/charts/ChartsView';
import { DataHubView } from './components/data/DataHubView';
import { AppShell } from './components/layout/AppShell';
import type { AppRoute } from './components/layout/BottomNav';
import { ConfirmDialog } from './components/layout/ConfirmDialog';
import { QuestionnaireView } from './components/questionnaire/QuestionnaireView';
import { RoutineView } from './components/routine/RoutineView';
import { ActiveWorkoutView } from './components/workout/ActiveWorkoutView';
import { loadEmergencySnapshot, saveEmergencySnapshot } from './db/emergencySnapshot';
import {
  bulkPutBackupRecords,
  deleteWorkoutSession,
  putCustomInsight,
  putDailyCheckIn,
  putMachineSetting,
  putMeta,
  putQuestionnaireSubmission,
  putWorkoutSession,
  readAllFromIdb,
} from './db/indexedDb';
import { mergeHistoricalBackup } from './db/mergeEngine';
import { deriveAthleteProfile } from './domain/personalization';
import { fetchStaticCatalogs } from './services/staticCatalogSync';
import type {
  AIInsightsBundle,
  AppDatabaseState,
  DailyCheckInLog,
  DayCode,
  QuestionnaireAnswer,
  QuestionnaireSubmission,
  SilviaHistoricalBackup,
  WorkoutSessionLog,
} from './types/models';
import { generateId } from './utils/id';

const VALID_ROUTES: AppRoute[] = ['hoy', 'rutina', 'graficas', 'cuestionario', 'datos'];

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (VALID_ROUTES.includes(hash as AppRoute)) {
    return hash as AppRoute;
  }
  return 'hoy';
}

interface PendingConfirm {
  title: string;
  message: string;
  confirmLabel: string;
  tone: 'danger' | 'primary';
  onConfirm: () => Promise<void>;
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [state, setState] = useState<AppDatabaseState | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingStartDay, setPendingStartDay] = useState<DayCode | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const navigate = useCallback((next: AppRoute) => {
    window.location.hash = `#/${next}`;
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseHashRoute());
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('hashchange', onHash);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistSnapshot = useCallback((nextState: AppDatabaseState) => {
    saveEmergencySnapshot(nextState);
  }, []);

  // Bootstrap desde IndexedDB + recuperación emergencia + sync estático desde ./data/*.json
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      try {
        const persisted = await readAllFromIdb();
        const emergency = loadEmergencySnapshot();

        let deviceId = persisted.deviceId ?? emergency?.deviceId ?? generateId('dev');
        if (!persisted.deviceId) {
          await putMeta('deviceId', deviceId);
        }

        // Recupera registros desde snapshot de emergencia si IndexedDB estuviera vacío
        const baseLocal = {
          athleteProfile: persisted.athleteProfile ?? emergency?.athleteProfile ?? null,
          workoutSessions:
            persisted.workoutSessions.length > 0
              ? persisted.workoutSessions
              : emergency?.workoutSessions ?? [],
          dailyCheckIns:
            persisted.dailyCheckIns.length > 0
              ? persisted.dailyCheckIns
              : emergency?.dailyCheckIns ?? [],
          questionnaireSubmissions:
            persisted.questionnaireSubmissions.length > 0
              ? persisted.questionnaireSubmissions
              : emergency?.questionnaireSubmissions ?? [],
          machineSettings:
            Object.keys(persisted.machineSettings).length > 0
              ? persisted.machineSettings
              : emergency?.machineSettings ?? {},
          customAiInsights:
            persisted.customAiInsights.length > 0
              ? persisted.customAiInsights
              : emergency?.customAiInsights ?? [],
        };

        let routine = persisted.routine;
        let questionnaire = persisted.questionnaire;
        let aiInsights = persisted.aiInsights;
        let manifest = persisted.manifest;
        let lastStaticSyncAt = persisted.lastStaticSyncAt ?? emergency?.lastStaticSyncAt;
        let merged = mergeHistoricalBackup(baseLocal, {});

        try {
          const catalogs = await fetchStaticCatalogs();
          const shouldUpdateRoutine =
            !routine || catalogs.manifest.routineVersion !== manifest?.routineVersion;
          const shouldUpdateQ =
            !questionnaire ||
            catalogs.manifest.questionnaireVersion !== manifest?.questionnaireVersion;
          const shouldUpdateAi =
            !aiInsights || catalogs.manifest.aiInsightsVersion !== manifest?.aiInsightsVersion;

          if (shouldUpdateRoutine) {
            routine = catalogs.routine;
            await putMeta('routine', routine);
          }
          if (shouldUpdateQ) {
            questionnaire = catalogs.questionnaire;
            await putMeta('questionnaire', questionnaire);
          }
          if (shouldUpdateAi) {
            aiInsights = catalogs.aiInsights;
            await putMeta('aiInsights', aiInsights);
          }
          manifest = catalogs.manifest;
          await putMeta('manifest', manifest);

          merged = mergeHistoricalBackup(baseLocal, catalogs.historySeed);
          if (
            merged.stats.sessionsAdded > 0 ||
            merged.stats.checkInsAdded > 0 ||
            merged.stats.submissionsAdded > 0
          ) {
            await bulkPutBackupRecords(merged);
          }

          lastStaticSyncAt = new Date().toISOString();
          await putMeta('lastStaticSyncAt', lastStaticSyncAt);
        } catch {
          // Offline en el gimnasio: seguimos con lo almacenado en IndexedDB
        }

        if (!routine || !questionnaire || !aiInsights) {
          throw new Error(
            'No se pudieron cargar los catálogos iniciales de la rutina. Comprueba tu conexión la primera vez que abres la app.'
          );
        }

        const nextState: AppDatabaseState = {
          deviceId,
          lastStaticSyncAt,
          lastExportAt: persisted.lastExportAt ?? emergency?.lastExportAt,
          manifest,
          routine,
          questionnaire,
          aiInsights,
          customAiInsights: merged.customAiInsights,
          athleteProfile: merged.athleteProfile,
          questionnaireSubmissions: merged.questionnaireSubmissions,
          workoutSessions: merged.workoutSessions,
          dailyCheckIns: merged.dailyCheckIns,
          machineSettings: merged.machineSettings,
          activeSlotSwaps:
            Object.keys(persisted.activeSlotSwaps).length > 0
              ? persisted.activeSlotSwaps
              : emergency?.activeSlotSwaps ?? {},
        };

        if (!cancelled) {
          persistSnapshot(nextState);
          setState(nextState);
        }
      } catch (err) {
        if (!cancelled) {
          setBootError((err as Error).message || 'Error al iniciar la aplicación.');
        }
      }
    };

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [persistSnapshot]);

  const updateAndMirror = useCallback(
    (updater: (curr: AppDatabaseState) => AppDatabaseState) => {
      setState((curr) => {
        if (!curr) return curr;
        const next = updater(curr);
        persistSnapshot(next);
        return next;
      });
    },
    [persistSnapshot]
  );

  const handleSubmitQuestionnaire = async (answers: QuestionnaireAnswer[]) => {
    if (!state) return;
    const nowIso = new Date().toISOString();
    const submission: QuestionnaireSubmission = {
      id: generateId('sub'),
      questionnaireId: state.questionnaire.id,
      questionnaireVersion: state.questionnaire.version,
      submittedAt: nowIso,
      updatedAt: nowIso,
      answers,
    };
    const nextProfile = deriveAthleteProfile(answers, state.routine);
    await putQuestionnaireSubmission(submission);
    await putMeta('athleteProfile', nextProfile);

    updateAndMirror((curr) => ({
      ...curr,
      athleteProfile: nextProfile,
      questionnaireSubmissions: [submission, ...curr.questionnaireSubmissions],
    }));
  };

  const handleSelectSlotVariant = async (slotOrder: string, variantId: string) => {
    if (!state) return;
    const nextSwaps = { ...state.activeSlotSwaps, [slotOrder]: variantId };
    updateAndMirror((curr) => ({ ...curr, activeSlotSwaps: nextSwaps }));
    await putMeta('activeSlotSwaps', nextSwaps);
  };

  const handleSaveMachineSetting = async (exerciseId: string, note: string) => {
    const rec = {
      exerciseId,
      note,
      updatedAt: new Date().toISOString(),
    };
    await putMachineSetting(rec);
    updateAndMirror((curr) => ({
      ...curr,
      machineSettings: { ...curr.machineSettings, [exerciseId]: rec },
    }));
  };

  const handleSaveDailyCheckIn = async (checkIn: DailyCheckInLog) => {
    await putDailyCheckIn(checkIn);
    updateAndMirror((curr) => {
      const others = curr.dailyCheckIns.filter((c) => c.id !== checkIn.id);
      return {
        ...curr,
        dailyCheckIns: [checkIn, ...others].sort((a, b) => b.date.localeCompare(a.date)),
      };
    });
  };

  const handleSaveSession = async (session: WorkoutSessionLog) => {
    await putWorkoutSession(session);
    updateAndMirror((curr) => {
      const others = curr.workoutSessions.filter((s) => s.id !== session.id);
      return {
        ...curr,
        workoutSessions: [session, ...others].sort((a, b) => b.date.localeCompare(a.date)),
      };
    });
  };

  const handleDeleteSessionRequest = (sessionId: string, label: string) => {
    setPendingConfirm({
      title: '¿Borrar esta sesión?',
      message: `Se eliminará permanentemente la sesión del ${label} de este dispositivo.`,
      confirmLabel: 'Sí, borrar',
      tone: 'danger',
      onConfirm: async () => {
        await deleteWorkoutSession(sessionId);
        updateAndMirror((curr) => ({
          ...curr,
          workoutSessions: curr.workoutSessions.filter((s) => s.id !== sessionId),
        }));
      },
    });
  };

  const handleImportBackup = async (backup: SilviaHistoricalBackup) => {
    if (!state) {
      return { sessionsAdded: 0, sessionsUpdated: 0, checkInsAdded: 0, submissionsAdded: 0 };
    }
    const merged = mergeHistoricalBackup(
      {
        athleteProfile: state.athleteProfile,
        workoutSessions: state.workoutSessions,
        dailyCheckIns: state.dailyCheckIns,
        questionnaireSubmissions: state.questionnaireSubmissions,
        machineSettings: state.machineSettings,
        customAiInsights: state.customAiInsights,
      },
      backup
    );
    await bulkPutBackupRecords(merged);
    updateAndMirror((curr) => ({
      ...curr,
      athleteProfile: merged.athleteProfile,
      workoutSessions: merged.workoutSessions,
      dailyCheckIns: merged.dailyCheckIns,
      questionnaireSubmissions: merged.questionnaireSubmissions,
      machineSettings: merged.machineSettings,
      customAiInsights: merged.customAiInsights,
    }));
    return merged.stats;
  };

  const handleImportAiInsights = async (bundle: AIInsightsBundle) => {
    await putCustomInsight(bundle);
    updateAndMirror((curr) => ({
      ...curr,
      customAiInsights: [
        bundle,
        ...curr.customAiInsights.filter((b) => b.id !== bundle.id),
      ],
    }));
  };

  const handleExportCompleted = async () => {
    const ts = new Date().toISOString();
    await putMeta('lastExportAt', ts);
    updateAndMirror((curr) => ({ ...curr, lastExportAt: ts }));
  };

  const handleRequestCloudSync = (callback: () => Promise<void>) => {
    setPendingConfirm({
      title: '¿Enviar copia a Google Drive?',
      message:
        'Se enviarán tus sesiones, series, check-ins y test inicial a la URL de Google Apps Script configurada en este dispositivo.',
      confirmLabel: 'Enviar copia',
      tone: 'primary',
      onConfirm: callback,
    });
  };

  if (bootError) {
    return (
      <main className="app-main" style={{ paddingTop: 48 }}>
        <div className="banner danger" role="alert">
          <h1>No se pudo iniciar la app</h1>
          <p>{bootError}</p>
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="app-main" style={{ paddingTop: 64, textAlign: 'center' }}>
        <div className="brand-badge" style={{ margin: '0 auto 12px' }}>
          S
        </div>
        <p style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
          Cargando tu espacio de entrenamiento...
        </p>
      </main>
    );
  }

  const unsyncedSessionsCount = state.lastExportAt
    ? state.workoutSessions.filter(
        (s) => Date.parse(s.updatedAt) > Date.parse(state.lastExportAt ?? '0')
      ).length
    : state.workoutSessions.length;

  return (
    <AppShell
      activeRoute={route}
      onNavigate={navigate}
      isOnline={isOnline}
      unsyncedSessionsCount={unsyncedSessionsCount}
    >
      {route === 'hoy' && (
        <ActiveWorkoutView
          routine={state.routine}
          profile={state.athleteProfile}
          hasOnboardingSubmission={state.questionnaireSubmissions.length > 0}
          workoutSessions={state.workoutSessions}
          dailyCheckIns={state.dailyCheckIns}
          activeSlotSwaps={state.activeSlotSwaps}
          machineSettings={state.machineSettings}
          initialDayCode={pendingStartDay}
          onOpenOnboarding={() => navigate('cuestionario')}
          onSelectSlotVariant={handleSelectSlotVariant}
          onSaveDailyCheckIn={handleSaveDailyCheckIn}
          onSaveSession={handleSaveSession}
        />
      )}

      {route === 'rutina' && (
        <RoutineView
          routine={state.routine}
          profile={state.athleteProfile}
          activeSlotSwaps={state.activeSlotSwaps}
          machineSettings={state.machineSettings}
          onSelectSlotVariant={handleSelectSlotVariant}
          onSaveMachineSetting={handleSaveMachineSetting}
          onStartDay={(dayCode) => {
            setPendingStartDay(dayCode);
            navigate('hoy');
          }}
        />
      )}

      {route === 'graficas' && (
        <ChartsView
          routine={state.routine}
          sessions={state.workoutSessions}
          checkIns={state.dailyCheckIns}
          aiInsights={state.aiInsights}
          customAiInsights={state.customAiInsights}
          onImportAiInsights={handleImportAiInsights}
        />
      )}

      {route === 'cuestionario' && (
        <QuestionnaireView
          schema={state.questionnaire}
          latestSubmission={state.questionnaireSubmissions[0] ?? null}
          profile={state.athleteProfile}
          onSubmit={handleSubmitQuestionnaire}
        />
      )}

      {route === 'datos' && (
        <DataHubView
          state={state}
          onDeleteSessionRequest={handleDeleteSessionRequest}
          onImportBackup={handleImportBackup}
          onExportCompleted={handleExportCompleted}
          onRequestCloudSync={handleRequestCloudSync}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={async () => {
          const action = pendingConfirm?.onConfirm;
          setPendingConfirm(null);
          if (action) await action();
        }}
      />
    </AppShell>
  );
};
