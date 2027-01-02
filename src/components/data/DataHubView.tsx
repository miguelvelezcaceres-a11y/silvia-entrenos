import React, { useState } from 'react';
import {
  buildBackupPayload,
  buildSetsCsv,
  decodeTransferCode,
  encodeTransferCode,
  shareBackupFile,
  triggerDownload,
  validateBackupJson,
} from '../../services/exportImportService';
import {
  getSavedWebhookUrl,
  pushBackupToWebhook,
  saveWebhookUrl,
} from '../../services/cloudSyncService';
import type { AppDatabaseState, SilviaHistoricalBackup } from '../../types/models';
import { formatDateEs } from '../../utils/id';

import { IconChevronLeft } from '../ui/Icons';

interface DataHubViewProps {
  state: AppDatabaseState;
  onDeleteSessionRequest: (sessionId: string, label: string) => void;
  onImportBackup: (backup: SilviaHistoricalBackup) => Promise<{
    sessionsAdded: number;
    sessionsUpdated: number;
    checkInsAdded: number;
    submissionsAdded: number;
  }>;
  onExportCompleted: () => Promise<void>;
  onRequestCloudSync: (callback: () => Promise<void>) => void;
  onBack?: () => void;
}

export const DataHubView: React.FC<DataHubViewProps> = ({
  state,
  onDeleteSessionRequest,
  onImportBackup,
  onExportCompleted,
  onRequestCloudSync,
  onBack,
}) => {
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'success' | 'danger' | 'info';
    text: string;
  } | null>(null);
  const [transferCodeInput, setTransferCodeInput] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(() => getSavedWebhookUrl());

  const totalWorkingSets = state.workoutSessions.reduce(
    (sum, s) => sum + s.sets.filter((st) => st.setType !== 'warmup' && st.completed).length,
    0
  );

  const handleExportJson = async () => {
    const dateTag = new Date().toISOString().slice(0, 10);
    const json = JSON.stringify(buildBackupPayload(state), null, 2);
    triggerDownload(`silvia-historico-${dateTag}.json`, json, 'application/json;charset=utf-8');
    await onExportCompleted();
    setStatusBanner({
      tone: 'success',
      text: `Respaldo JSON descargado (silvia-historico-${dateTag}.json). Súbelo a Google Drive → Sincronizaciones PWA para que el Entrenador lo lea.`,
    });
  };

  const handleExportCsv = async () => {
    const dateTag = new Date().toISOString().slice(0, 10);
    const csv = buildSetsCsv(state);
    triggerDownload(`silvia-series-${dateTag}.csv`, csv, 'text/csv;charset=utf-8');
    await onExportCompleted();
    setStatusBanner({
      tone: 'success',
      text: `Tabla CSV descargada (silvia-series-${dateTag}.csv) lista para abrir en Google Sheets o Excel.`,
    });
  };

  const handleShare = async () => {
    const res = await shareBackupFile(state);
    await onExportCompleted();
    setStatusBanner({
      tone: 'success',
      text:
        res === 'shared'
          ? 'Hoja de compartir abierta. Guárdala en Google Drive → Sincronizaciones PWA.'
          : 'Archivo JSON descargado (tu navegador no admite compartir archivo directo).',
    });
  };

  const handleCopyTransferCode = async () => {
    const code = encodeTransferCode(buildBackupPayload(state));
    setGeneratedCode(code);
    try {
      await navigator.clipboard.writeText(code);
      setStatusBanner({
        tone: 'success',
        text: 'Código de traspaso copiado. Pégalo en la app instalada en tu pantalla de inicio.',
      });
    } catch {
      setStatusBanner({
        tone: 'info',
        text: 'Código generado abajo. Cópialo manualmente y pégalo en la app instalada.',
      });
    }
  };

  const handleApplyTransferCode = async () => {
    const res = decodeTransferCode(transferCodeInput);
    if (!res.ok) {
      setStatusBanner({ tone: 'danger', text: res.error });
      return;
    }
    const stats = await onImportBackup(res.data);
    setTransferCodeInput('');
    setStatusBanner({
      tone: 'success',
      text: `Traspaso completado: +${stats.sessionsAdded} sesiones, +${stats.checkInsAdded} check-ins, +${stats.submissionsAdded} test(s).`,
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const res = validateBackupJson(text);
    if (!res.ok) {
      setStatusBanner({ tone: 'danger', text: res.error });
      return;
    }
    const stats = await onImportBackup(res.data);
    setStatusBanner({
      tone: 'success',
      text: `Copia fusionada sin borrar tus datos: +${stats.sessionsAdded} sesiones nuevas (${stats.sessionsUpdated} actualizadas), +${stats.checkInsAdded} check-ins.`,
    });
  };

  const handleSaveWebhook = () => {
    saveWebhookUrl(webhookUrl);
    setStatusBanner({
      tone: 'info',
      text: webhookUrl.trim()
        ? 'URL de sincronización guardada solo en este dispositivo.'
        : 'URL de sincronización eliminada.',
    });
  };

  const handleCloudSync = () => {
    onRequestCloudSync(async () => {
      const res = await pushBackupToWebhook(webhookUrl, state);
      if (res.ok) await onExportCompleted();
      setStatusBanner({ tone: res.ok ? 'success' : 'danger', text: res.messageEs });
    });
  };

  return (
    <section aria-labelledby="data-heading" className="view-stack">
      <div className="page-header">
        {onBack && (
          <button
            type="button"
            className="btn-ghost"
            style={{ alignSelf: 'flex-start', paddingLeft: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={onBack}
          >
            <IconChevronLeft size={18} />
            <span>Perfil</span>
          </button>
        )}
        <h1 id="data-heading" className="page-title">
          Histórico y Copias
        </h1>
        <p className="page-subtitle">
          Tus datos se guardan offline y se sincronizan en la nube al conectar tu cuenta de Google en
          Perfil.
        </p>
      </div>

      <div className="card">
        <div id="sync-summary-stats" className="grid-2">
          <div className="stat-tile">
            <span className="stat-value">{state.workoutSessions.length}</span>
            <span className="stat-label">Sesiones guardadas</span>
          </div>
          <div className="stat-tile">
            <span className="stat-value">{totalWorkingSets}</span>
            <span className="stat-label">Series efectivas</span>
          </div>
          <div className="stat-tile">
            <span className="stat-value">{state.dailyCheckIns.length}</span>
            <span className="stat-label">Check-ins diarios</span>
          </div>
          <div className="stat-tile">
            <span className="stat-value">
              {state.questionnaireSubmissions.length > 0 ? 'Listo' : 'Pendiente'}
            </span>
            <span className="stat-label">Test inicial</span>
          </div>
        </div>
      </div>

      {statusBanner && (
        <div
          id="import-status-banner"
          className={`banner ${statusBanner.tone}`}
          role={statusBanner.tone === 'danger' ? 'alert' : 'status'}
        >
          {statusBanner.text}
        </div>
      )}

      <div className="card">
        <h2 className="card-title">Copia de seguridad y envío a Drive</h2>
        <p className="card-subtitle">
          {state.lastExportAt
            ? `Última copia: ${new Date(state.lastExportAt).toLocaleString('es-ES')}`
            : 'Todavía no has exportado ninguna copia desde este móvil.'}
        </p>
        <button
          id="share-backup-btn"
          type="button"
          className="btn btn-primary btn-full"
          onClick={handleShare}
        >
          Compartir copia a Drive / WhatsApp
        </button>
        <div className="grid-2">
          <button
            id="export-backup-json-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportJson}
          >
            Descargar JSON
          </button>
          <button
            id="export-backup-csv-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportCsv}
          >
            Descargar CSV
          </button>
        </div>

        <label htmlFor="import-backup-file-input" className="btn btn-secondary btn-full file-label-btn">
          Importar / Fusionar copia JSON
        </label>
        <input
          id="import-backup-file-input"
          type="file"
          accept=".json,application/json"
          className="file-input-hidden"
          onChange={handleImportFile}
        />
      </div>

      <div className="card">
        <h2 className="card-title">Traspaso rápido (Safari → App instalada)</h2>
        <p className="card-subtitle">
          Si probaste la web en Safari antes de añadirla a inicio en iPhone, copia este código y
          pégalo en la app instalada.
        </p>
        <button
          id="copy-transfer-code-btn"
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleCopyTransferCode}
        >
          Generar y copiar código
        </button>
        {generatedCode && (
          <textarea
            readOnly
            className="textarea tabular"
            style={{ fontSize: 11, minHeight: 56 }}
            value={generatedCode}
          />
        )}
        <div className="field">
          <label className="field-label" htmlFor="paste-transfer-code-input">
            Pegar código recibido
          </label>
          <input
            id="paste-transfer-code-input"
            type="text"
            className="input tabular"
            placeholder="SILVIA1:..."
            value={transferCodeInput}
            onChange={(e) => setTransferCodeInput(e.target.value)}
          />
        </div>
        <button
          id="apply-transfer-code-btn"
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={!transferCodeInput.trim()}
          onClick={handleApplyTransferCode}
        >
          Aplicar código de traspaso
        </button>
      </div>

      <div className="card">
        <h2 className="card-title">Sincronización directa opcional (Apps Script)</h2>
        <p className="card-subtitle">
          Opcional: pega la URL HTTPS de tu Google Apps Script (guardada solo en este teléfono)
          para enviar tus copias directamente a la hoja maestra.
        </p>
        <div className="field">
          <label className="field-label" htmlFor="cloud-sync-webhook-input">
            URL del Webhook (HTTPS)
          </label>
          <input
            id="cloud-sync-webhook-input"
            type="url"
            className="input"
            placeholder="https://script.google.com/macros/s/.../exec"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
          />
        </div>
        <div className="grid-2">
          <button
            id="save-webhook-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleSaveWebhook}
          >
            Guardar URL
          </button>
          <button
            id="cloud-sync-now-btn"
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!webhookUrl.trim()}
            onClick={handleCloudSync}
          >
            Sincronizar ahora
          </button>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Historial de sesiones</h2>
        <div id="history-sessions-list" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {state.workoutSessions.length === 0 ? (
            <p className="card-subtitle">Aún no has guardado ninguna sesión.</p>
          ) : (
            state.workoutSessions.map((s) => {
              const effSets = s.sets.filter((st) => st.setType !== 'warmup' && st.completed).length;
              return (
                <div key={s.id} className="history-row" data-history-session-id={s.id}>
                  <div className="history-meta">
                    <strong>
                      {formatDateEs(s.date)} · {s.dayNameSnapshot}
                    </strong>
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {effSets} series efectivas
                      {s.sessionRpe ? ` · RPE ${s.sessionRpe}/10` : ''}
                      {s.overallFeeling ? ` · ${s.overallFeeling}` : ''}
                    </span>
                    {s.sessionNotes && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        “{s.sessionNotes}”
                      </span>
                    )}
                  </div>
                  <button
                    id={`delete-session-btn-${s.id}`}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--accent)' }}
                    onClick={() =>
                      onDeleteSessionRequest(s.id, `${formatDateEs(s.date)} (${s.dayCode})`)
                    }
                  >
                    Borrar
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Check-ins diarios</h2>
        <div id="history-checkins-list" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {state.dailyCheckIns.length === 0 ? (
            <p className="card-subtitle">Aún no has registrado ningún check-in diario.</p>
          ) : (
            state.dailyCheckIns.map((c) => (
              <div key={c.id} className="history-row">
                <div className="history-meta">
                  <strong>{formatDateEs(c.date)}</strong>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    Energía {c.energyLevel}/5 · Sueño {c.sleepQuality}/5 · Agujetas{' '}
                    {c.sorenessLevel}/5 · Motivación {c.motivationLevel}/5
                  </span>
                  {c.cycleTag && (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Fase: {c.cycleTag}
                    </span>
                  )}
                  {c.notes && (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>“{c.notes}”</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
