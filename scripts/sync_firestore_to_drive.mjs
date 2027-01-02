#!/usr/bin/env node
/**
 * Puente Firestore -> Google Drive & Hoja Maestra de Silvia.
 *
 * Uso:
 *   node scripts/sync_firestore_to_drive.mjs --status
 *   node scripts/sync_firestore_to_drive.mjs --export-json /tmp/silvia_cloud.json
 *
 * Lee las colecciones en vivo de Firestore (silvia-entrenos-4827 / silvia-entrenos-db)
 * usando el token de gcloud autenticado, genera un SilviaHistoricalBackup unificado
 * y permite volcarlo a la Hoja Maestra de Google Sheets o a Sincronizaciones PWA.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function getAccessToken() {
  if (process.env.CLOUDSDK_AUTH_ACCESS_TOKEN) {
    return process.env.CLOUDSDK_AUTH_ACCESS_TOKEN.trim();
  }
  if (process.env.CLOUDSDK_AUTH_ACCESS_TOKEN_FILE) {
    return fs.readFileSync(process.env.CLOUDSDK_AUTH_ACCESS_TOKEN_FILE, 'utf8').trim();
  }
  return execSync('gcloud auth print-access-token --quiet', { encoding: 'utf8' }).trim();
}

async function listCollection(projectId, databaseId, collectionId, token) {
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/${collectionId}?pageSize=500`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Goog-User-Project': projectId,
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Firestore ${collectionId} HTTP ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  return data.documents ?? [];
}

function strField(doc, key) {
  return doc.fields?.[key]?.stringValue ?? '';
}

function parseJsonField(doc, key) {
  const raw = strField(doc, key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function main() {
  const args = process.argv.slice(2);
  const cfg = readJson('firebase-applet-config.json');
  const projectId = cfg.projectId || 'silvia-entrenos-4827';
  const databaseId = cfg.firestoreDatabaseId || 'silvia-entrenos-db';
  const token = getAccessToken();

  const [users, sessionsDocs, checkInsDocs, subsDocs, insightsDocs] = await Promise.all([
    listCollection(projectId, databaseId, 'users', token),
    listCollection(projectId, databaseId, 'workoutSessions', token),
    listCollection(projectId, databaseId, 'dailyCheckIns', token),
    listCollection(projectId, databaseId, 'questionnaireSubmissions', token),
    listCollection(projectId, databaseId, 'customAiInsights', token),
  ]);

  const latestUser = users[0] ?? null;
  const athleteProfile = latestUser ? parseJsonField(latestUser, 'athleteProfileJson') : null;
  const machineSettings = (latestUser ? parseJsonField(latestUser, 'machineSettingsJson') : null) ?? {};

  const backup = {
    schemaVersion: '1.0.0',
    athleteId: 'silvia',
    exportedAt: new Date().toISOString(),
    deviceId: 'firestore-cloud-bridge',
    athleteProfile,
    questionnaireSubmissions: subsDocs
      .map((d) => parseJsonField(d, 'payloadJson'))
      .filter(Boolean),
    workoutSessions: sessionsDocs
      .map((d) => parseJsonField(d, 'payloadJson'))
      .filter(Boolean),
    dailyCheckIns: checkInsDocs
      .map((d) => parseJsonField(d, 'payloadJson'))
      .filter(Boolean),
    machineSettings,
    customAiInsights: insightsDocs
      .map((d) => parseJsonField(d, 'payloadJson'))
      .filter(Boolean),
  };

  console.log(
    `Firestore [${projectId}/${databaseId}] -> usuarios: ${users.length}, sesiones: ${backup.workoutSessions.length}, check-ins: ${backup.dailyCheckIns.length}, tests: ${backup.questionnaireSubmissions.length}, insights IA: ${backup.customAiInsights.length}`
  );

  const exportIdx = args.indexOf('--export-json');
  if (exportIdx !== -1 && args[exportIdx + 1]) {
    const outPath = path.resolve(args[exportIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(backup, null, 2), 'utf8');
    console.log(`Exportado snapshot unificado en: ${outPath}`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
