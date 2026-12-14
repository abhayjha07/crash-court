export type CauseId =
  | 'gps_spoofing'
  | 'command_injection'
  | 'mechanical_fault'
  | 'sensor_attack';

export type ComponentId =
  | 'propellers'
  | 'gps_module'
  | 'flight_controller'
  | 'telemetry_radio'
  | 'battery';

export type EvidencePanelId =
  | 'flight_path'
  | 'gps_imu'
  | 'message_log'
  | 'vibration'
  | 'timeline';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type EnvironmentKind =
  | 'shed_roof'
  | 'delivery_pad'
  | 'tree_line'
  | 'urban_courtyard';

export interface TelemetryFrame {
  t: number;
  truePos: [number, number, number];
  gpsPos: [number, number, number];
  attitudeDeg: [number, number, number];
  baroAltM: number;
  gpsAltM: number;
  gpsImuResidualM: number;
  imuVelMs: number;
  gpsVelMs: number;
  motorPwm: [number, number, number, number];
  vibrationRmsG: number;
  gyroAccelDeltaDeg: number;
  batteryV: number;
}

export interface VibrationBin {
  freqHz: number;
  magnitudeG: number;
}

export interface MavlinkMessage {
  id: string;
  t: number;
  seq: number;
  source: string;
  msgType: string;
  command: string;
  signed: boolean;
  signatureValid: boolean;
  duplicateSeq: boolean;
  notes?: string;
}

export interface TimelineEvent {
  id: string;
  t: number;
  severity: 'info' | 'warn' | 'critical';
  subsystem: ComponentId;
  title: string;
  detail: string;
}

export interface ClueDefinition {
  id: string;
  panel: EvidencePanelId;
  subsystem: ComponentId;
  timestamp?: number;
  label: string;
  summary: string;
  isPrimaryEvidence: boolean;
  isRedHerring: boolean;
  explanation: string;
}

export interface CrashSitePose {
  position: [number, number, number];
  rotationDeg: [number, number, number];
  environment: EnvironmentKind;
}

export interface CaseData {
  id: string;
  code: string;
  title: string;
  difficulty: Difficulty;
  seed: number;
  location: string;
  incidentDate: string;
  ownerStatement: string;
  missionSummary: string;
  flightDurationSec: number;
  trueCause: CauseId;
  faultOnsetSec: number;
  impactSec: number;
  crashSitePose: CrashSitePose;
  frames: TelemetryFrame[];
  vibrationSpectrum: VibrationBin[];
  messages: MavlinkMessage[];
  events: TimelineEvent[];
  clues: ClueDefinition[];
  mitigations: string[];
}

export type InvestigatorRank = 'S' | 'A' | 'B' | 'C' | 'F';

export interface VerdictSubmission {
  selectedCause: CauseId;
  pinnedClueIds: readonly string[];
}

export interface VerdictPoints {
  cause: number;
  recall: number;
  precision: number;
  total: number;
}

export interface VerdictResult {
  causeCorrect: boolean;
  selectedCause: CauseId;
  trueCause: CauseId;
  points: VerdictPoints;
  evidenceStatus: 'unsupported' | 'no_majority' | 'unfiltered' | 'accepted';
  rank: InvestigatorRank;
  rankLabel: string;
  matchedPrimaryClues: ClueDefinition[];
  missedPrimaryClues: ClueDefinition[];
  flaggedRedHerrings: ClueDefinition[];
  extraBenignClues: ClueDefinition[];
}

export interface CaseProgressRecord {
  caseId: string;
  bestScore: number;
  bestRank: InvestigatorRank;
  solved: boolean;
  attempts: number;
  lastAttemptAt: string;
}
