#!/usr/bin/env node
/**
 * sync_hub.mjs — Utilidad CLI para conversaciones futuras (Admin y Entrenador).
 * Uso:
 *   node scripts/sync_hub.mjs --help
 *   node scripts/sync_hub.mjs --status
 *   node scripts/sync_hub.mjs --validate-json <ruta.json>
 *   node scripts/sync_hub.mjs --merge-backup <backup.json>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const REGISTRY_PATH = path.join(ROOT, '.agents', 'project-registry.json');
const DATA_DIR = path.join(ROOT, 'public', 'data');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, obj) {
  fs.writeFileSync(filePath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
}

function printHelp() {
  console.log(`silvia-entrenos · sync_hub.mjs
Opciones:
  --help                   Muestra esta ayuda
  --status                 Muestra versiones de public/data/*.json y IDs del registro
  --validate-json <file>   Valida contratos schemaVersion 1.0.0 (backup, routine, ai-insights, questionnaire)
  --merge-backup <file>    Fusiona de forma idempotente un respaldo JSON en public/data/history-seed.json
`);
}

function showStatus() {
  const manifest = readJson(path.join(DATA_DIR, 'manifest.json'));
  const seed = readJson(path.join(DATA_DIR, 'history-seed.json'));
  let registry = null;
  if (fs.existsSync(REGISTRY_PATH)) {
    registry = readJson(REGISTRY_PATH);
  }
  console.log(
    JSON.stringify(
      {
        manifest,
        historySeedStats: {
          sessions: seed.workoutSessions?.length ?? 0,
          checkIns: seed.dailyCheckIns?.length ?? 0,
          submissions: seed.questionnaireSubmissions?.length ?? 0,
        },
        registryPresent: Boolean(registry),
        githubPagesUrl: registry?.githubPagesUrl ?? null,
        masterSpreadsheetId: registry?.googleDrive?.masterSpreadsheetId ?? null,
      },
      null,
      2
    )
  );
}

function validateJsonFile(fileArg) {
  const abs = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(abs)) {
    console.error(`ERROR: No existe el archivo ${abs}`);
    process.exit(1);
  }
  const obj = readJson(abs);
  if (obj.schemaVersion !== '1.0.0') {
    console.error(`ERROR: schemaVersion inválido (${obj.schemaVersion}); se esperaba "1.0.0".`);
    process.exit(1);
  }
  if (Array.isArray(obj.days) && obj.progressionModel === 'double_progression_rir') {
    const slotCount = obj.days.reduce((sum, d) => sum + (d.exercises?.length ?? 0), 0);
    console.log(`OK [RoutineProgram]: ${obj.version} · ${obj.days.length} días · ${slotCount} slots`);
    return;
  }
  if (Array.isArray(obj.charts) && typeof obj.executiveSummary === 'string') {
    console.log(`OK [AIInsightsBundle]: ${obj.version} · ${obj.charts.length} gráficas declarativas`);
    return;
  }
  if (obj.athleteId === 'silvia' && Array.isArray(obj.workoutSessions)) {
    console.log(
      `OK [SilviaHistoricalBackup]: ${obj.workoutSessions.length} sesiones · ${obj.dailyCheckIns?.length ?? 0} check-ins · ${obj.questionnaireSubmissions?.length ?? 0} test(s)`
    );
    return;
  }
  if (Array.isArray(obj.blocks)) {
    const qCount = obj.blocks.reduce((sum, b) => sum + (b.questions?.length ?? 0), 0);
    console.log(`OK [QuestionnaireSchema]: ${obj.version} · ${obj.blocks.length} bloques · ${qCount} preguntas`);
    return;
  }
  console.log('OK [Manifest/Generic v1.0.0]: JSON válido con schemaVersion 1.0.0');
}

function mergeById(localArr = [], incomingArr = []) {
  const map = new Map(localArr.map((x) => [x.id, x]));
  let added = 0;
  let updated = 0;
  for (const item of incomingArr) {
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      added += 1;
      continue;
    }
    const prevTs = Date.parse(prev.updatedAt || prev.submittedAt || '0');
    const incTs = Date.parse(item.updatedAt || item.submittedAt || '0');
    if (incTs > prevTs) {
      map.set(item.id, item);
      updated += 1;
    }
  }
  return { merged: Array.from(map.values()), added, updated };
}

function mergeBackup(backupArg) {
  const abs = path.resolve(process.cwd(), backupArg);
  const incoming = readJson(abs);
  if (incoming.schemaVersion !== '1.0.0' || incoming.athleteId !== 'silvia') {
    console.error('ERROR: El archivo no cumple SilviaHistoricalBackup v1.0.0.');
    process.exit(1);
  }
  const seedPath = path.join(DATA_DIR, 'history-seed.json');
  const current = readJson(seedPath);

  const sess = mergeById(current.workoutSessions, incoming.workoutSessions);
  const chk = mergeById(current.dailyCheckIns, incoming.dailyCheckIns);
  const sub = mergeById(current.questionnaireSubmissions, incoming.questionnaireSubmissions);
  const machineSettings = { ...(current.machineSettings ?? {}), ...(incoming.machineSettings ?? {}) };

  const nextSeed = {
    schemaVersion: '1.0.0',
    athleteId: 'silvia',
    exportedAt: new Date().toISOString(),
    deviceId: 'sync-hub-cli',
    athleteProfile: incoming.athleteProfile ?? current.athleteProfile ?? null,
    questionnaireSubmissions: sub.merged,
    workoutSessions: sess.merged,
    dailyCheckIns: chk.merged,
    machineSettings,
    customAiInsights: current.customAiInsights ?? [],
  };

  writeJson(seedPath, nextSeed);
  console.log(
    JSON.stringify(
      {
        status: 'MERGED',
        sessionsAdded: sess.added,
        sessionsUpdated: sess.updated,
        checkInsAdded: chk.added,
        submissionsAdded: sub.added,
      },
      null,
      2
    )
  );
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help')) {
  printHelp();
} else if (args[0] === '--status') {
  showStatus();
} else if (args[0] === '--validate-json' && args[1]) {
  validateJsonFile(args[1]);
} else if (args[0] === '--merge-backup' && args[1]) {
  mergeBackup(args[1]);
} else {
  printHelp();
  process.exit(1);
}
