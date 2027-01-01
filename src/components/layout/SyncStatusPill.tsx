import React from 'react';

interface SyncStatusPillProps {
  isOnline: boolean;
  unsyncedSessionsCount: number;
  onClick: () => void;
}

export const SyncStatusPill: React.FC<SyncStatusPillProps> = ({
  isOnline,
  unsyncedSessionsCount,
  onClick,
}) => {
  const backupDue = isOnline && unsyncedSessionsCount >= 2;
  const label = !isOnline
    ? 'Offline'
    : backupDue
      ? `Copia (${unsyncedSessionsCount})`
      : 'Guardado';

  return (
    <button
      id="sync-status-pill"
      type="button"
      className={`status-pill ${!isOnline ? 'offline' : backupDue ? 'backup-due' : ''}`}
      onClick={onClick}
      aria-label={`Estado de datos: ${label}`}
    >
      <span className="status-dot" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
};
