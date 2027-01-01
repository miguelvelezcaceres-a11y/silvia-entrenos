export const SCHEMA_VERSION = '1.0.0' as const;
export type SchemaVersion = typeof SCHEMA_VERSION;

export type DayCode = 'LEGS_A' | 'PUSH' | 'PULL' | 'LEGS_B';

export type MuscleGroup =
  | 'cuadriceps'
  | 'gluteo'
  | 'isquios'
  | 'espalda'
  | 'pecho'
  | 'hombro_anterior'
  | 'hombro_lateral'
  | 'hombro_posterior'
  | 'biceps'
  | 'triceps'
  | 'aductores'
  | 'gemelo'
  | 'core';

export type SetType = 'warmup' | 'working' | 'top' | 'backoff';
export type JointComfort = 'green' | 'yellow' | 'red';
export type SessionFeeling = 'great' | 'good' | 'heavy' | 'discomfort';
export type LoggingMode = 'quick' | 'detailed';
export type ChartMetric = 'top_weight' | 'e1rm' | 'volume';
export type ChartRange = '4w' | '12w' | 'all';

export interface DataManifest {
  schemaVersion: SchemaVersion;
  updatedAt: string;
  routineVersion: string;
  questionnaireVersion: string;
  aiInsightsVersion: string;
  historySeedVersion: string;
}

export interface ExerciseVariant {
  id: string;
  nameEs: string;
  equipment: string;
  note?: string;
}

export interface WorkingSetTarget {
  setIndex: number;
  repMin: number;
  repMax: number;
  targetRir: number;
}

export interface RoutineExerciseSlot {
  slotOrder: string;
  primaryVariant: ExerciseVariant;
  swapVariants: ExerciseVariant[];
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  warmupSetsCount: number;
  workingSets: WorkingSetTarget[];
  restSeconds: number;
  tempo: string;
  cuesEs: string[];
  incrementKg: {
    min: number;
    standard: number;
  };
  isHeavyLowerCompound?: boolean;
}

export interface RoutineDay {
  dayCode: DayCode;
  order: number;
  titleEs: string;
  shortTitleEs: string;
  focusEs: string;
  estimatedMinutes: number;
  warmupStepsEs: string[];
  exercises: RoutineExerciseSlot[];
}

export interface MuscleVolumeTarget {
  muscle: MuscleGroup;
  labelEs: string;
  minSets: number;
  maxSets: number;
}

export interface RoutineProgram {
  schemaVersion: SchemaVersion;
  id: string;
  version: string;
  title: string;
  subtitle: string;
  effectiveFrom: string;
  updatedAt: string;
  authoredBy: string;
  progressionModel: 'double_progression_rir';
  authorNoteEs: string;
  volumeTargets: MuscleVolumeTarget[];
  days: RoutineDay[];
}

export type QuestionInputType =
  | 'single_select'
  | 'multi_select'
  | 'scale'
  | 'weights_matrix'
  | 'branch_and_slot'
  | 'exercise_prefs'
  | 'recovery_sliders'
  | 'toggle';

export interface QuestionOption {
  value: string;
  labelEs: string;
  hintEs?: string;
}

export interface QuestionnaireQuestion {
  id: string;
  promptEs: string;
  helperEs?: string;
  type: QuestionInputType;
  required?: boolean;
  maxSelect?: number;
  options?: QuestionOption[];
  scaleMin?: number;
  scaleMax?: number;
  scaleLabels?: Record<string, string>;
  fields?: Array<{ key: string; labelEs: string; placeholder?: string }>;
  exercises?: Array<{ id: string; labelEs: string }>;
  ruleSummaryEs: string;
}

export interface QuestionnaireBlock {
  id: string;
  titleEs: string;
  descriptionEs: string;
  questions: QuestionnaireQuestion[];
}

export interface QuestionnaireSchema {
  schemaVersion: SchemaVersion;
  id: string;
  version: string;
  titleEs: string;
  subtitleEs: string;
  estimatedMinutes: number;
  updatedAt: string;
  blocks: QuestionnaireBlock[];
}

export type QuestionAnswerValue =
  | string
  | number
  | boolean
  | string[]
  | Record<string, string | number | boolean>;

export interface QuestionnaireAnswer {
  questionId: string;
  value: QuestionAnswerValue;
  note?: string;
}

export interface QuestionnaireSubmission {
  id: string;
  questionnaireId: string;
  questionnaireVersion: string;
  submittedAt: string;
  updatedAt: string;
  answers: QuestionnaireAnswer[];
}

export interface JointFlag {
  area: string;
  severity: 'none' | 'mild' | 'avoid_load';
  notes?: string;
}

export interface AthleteProfile {
  athleteId: 'silvia';
  updatedAt: string;
  gymFacility: {
    name: string;
    branch: string;
    timeSlot: string;
    peakHoursMode: boolean;
  };
  schedule: {
    daysPerWeek: 4;
    preferredDays: string[];
    dayOrder: DayCode[];
    recommendedMapping: Array<{ weekday: string; dayCode: DayCode }>;
    maxSessionMin: number;
  };
  trainingAgeMonths: number;
  rirFamiliarityLevel: 1 | 2 | 3 | 4;
  showRirHelper: boolean;
  calibrationModeWeek1: boolean;
  baselineWeights: Record<string, { weightKg: number; reps: number }>;
  primaryGoals: string[];
  priorityMuscles: string[];
  jointFlags: JointFlag[];
  equipmentPreference: string[];
  exercisePreferences: {
    favorites: string[];
    disliked: string[];
    notes?: string;
  };
  recoveryBaseline: {
    sleepHours: number;
    stressLevel: number;
    dailyActivity: string;
  };
  uiPreferences: {
    loggingMode: LoggingMode;
    enableCycleTag: boolean;
  };
  activeAdaptations: string[];
  recommendedSlotSwaps: Record<string, string>;
}

export interface SetLogEntry {
  id: string;
  sessionId: string;
  date: string;
  slotOrder: string;
  exerciseId: string;
  exerciseNameSnapshot: string;
  setNumber: number;
  setType: SetType;
  weightKg: number;
  reps: number;
  rir: number;
  estimated1RmKg?: number;
  highRepWarning?: boolean;
  isPr: boolean;
  completed: boolean;
  tags: string[];
  note?: string;
  loggedAt: string;
}

export interface ExerciseFeedbackLog {
  exerciseId: string;
  slotOrder: string;
  pumpScore?: 1 | 2 | 3;
  jointComfort: JointComfort;
  jointArea?: string;
  note?: string;
}

export interface WorkoutSessionLog {
  id: string;
  date: string;
  startedAt: string;
  completedAt?: string;
  updatedAt: string;
  routineVersion: string;
  dayCode: DayCode;
  dayNameSnapshot: string;
  durationMin?: number;
  sessionRpe?: number;
  overallFeeling?: SessionFeeling;
  sessionNotes?: string;
  activeVariants: Record<string, string>;
  sets: SetLogEntry[];
  exerciseFeedback: Record<string, ExerciseFeedbackLog>;
}

export interface DailyCheckInLog {
  id: string;
  date: string;
  updatedAt: string;
  energyLevel: 1 | 2 | 3 | 4 | 5;
  sleepQuality: 1 | 2 | 3 | 4 | 5;
  sleepHours?: number;
  sorenessLevel: 1 | 2 | 3 | 4 | 5;
  soreMuscles: string[];
  motivationLevel: 1 | 2 | 3 | 4 | 5;
  cycleTag?: string;
  notes?: string;
}

export interface MachineSettingRecord {
  exerciseId: string;
  note: string;
  updatedAt: string;
}

export type AIChartType = 'line' | 'area' | 'bar' | 'grouped-bar' | 'target-band';
export type AIColorToken = 'primary' | 'secondary' | 'success' | 'warning';

export interface StaticChartDataSource {
  type: 'static_series';
  labels: string[];
  series: Array<{
    name: string;
    values: Array<number | null>;
    colorToken?: AIColorToken;
  }>;
}

export interface LiveQueryChartDataSource {
  type: 'live_query';
  query:
    | 'exercise_e1rm'
    | 'exercise_top_weight'
    | 'exercise_volume'
    | 'weekly_muscle_sets'
    | 'readiness_vs_rpe';
  exerciseIds?: string[];
  lookbackDays?: number;
}

export interface DeclarativeAIChartSpec {
  id: string;
  title: string;
  subtitle?: string;
  chartType: AIChartType;
  unit: string;
  yDomain?: [number | 'auto', number | 'auto'];
  referenceBand?: { min: number; max: number; label: string };
  dataSource: StaticChartDataSource | LiveQueryChartDataSource;
  coachCommentary: string;
}

export interface AIInsightHighlight {
  id: string;
  tone: 'positive' | 'attention' | 'neutral';
  title: string;
  detail: string;
}

export interface AIInsightsBundle {
  schemaVersion: SchemaVersion;
  id: string;
  version: string;
  generatedAt: string;
  generatedBy: string;
  periodLabel: string;
  executiveSummary: string;
  highlights: AIInsightHighlight[];
  charts: DeclarativeAIChartSpec[];
  actionItems: string[];
}

export interface SilviaHistoricalBackup {
  schemaVersion: SchemaVersion;
  athleteId: 'silvia';
  exportedAt: string;
  deviceId: string;
  athleteProfile: AthleteProfile | null;
  questionnaireSubmissions: QuestionnaireSubmission[];
  workoutSessions: WorkoutSessionLog[];
  dailyCheckIns: DailyCheckInLog[];
  machineSettings: Record<string, MachineSettingRecord>;
  customAiInsights: AIInsightsBundle[];
}

export interface AppDatabaseState {
  deviceId: string;
  lastStaticSyncAt?: string;
  lastExportAt?: string;
  manifest: DataManifest | null;
  routine: RoutineProgram;
  questionnaire: QuestionnaireSchema;
  aiInsights: AIInsightsBundle;
  customAiInsights: AIInsightsBundle[];
  athleteProfile: AthleteProfile | null;
  questionnaireSubmissions: QuestionnaireSubmission[];
  workoutSessions: WorkoutSessionLog[];
  dailyCheckIns: DailyCheckInLog[];
  machineSettings: Record<string, MachineSettingRecord>;
  activeSlotSwaps: Record<string, string>;
}
