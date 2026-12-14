import type { CauseId, ComponentId, EvidencePanelId } from './types';

export interface SubsystemMeta {
  id: ComponentId;
  name: string;
  shortName: string;
  defaultPanel: EvidencePanelId;
  roleSummary: string;
}

export interface EvidencePanelMeta {
  id: EvidencePanelId;
  shortcut: '1' | '2' | '3' | '4' | '5';
  label: string;
  shortLabel: string;
  description: string;
}

export interface CauseMeta {
  id: CauseId;
  label: string;
  shortLabel: string;
  summary: string;
}

export const SUBSYSTEMS: readonly SubsystemMeta[] = [
  {
    id: 'propellers',
    name: 'Propellers & Motors',
    shortName: 'Rotors / ESC',
    defaultPanel: 'vibration',
    roleSummary: '4 brushless motors, ESCs, and carbon blades. Check spectral peaks and PWM balance.',
  },
  {
    id: 'gps_module',
    name: 'GPS Module',
    shortName: 'GNSS Receiver',
    defaultPanel: 'gps_imu',
    roleSummary: 'L1 GNSS receiver providing position/altitude fixes. Cross-check against IMU and baro.',
  },
  {
    id: 'flight_controller',
    name: 'Flight Controller / IMU',
    shortName: 'FC & IMU',
    defaultPanel: 'gps_imu',
    roleSummary: 'Attitude estimator, MEMS gyro/accel fusion, and mode state machine.',
  },
  {
    id: 'telemetry_radio',
    name: 'Telemetry Radio',
    shortName: 'MAVLink Radio',
    defaultPanel: 'message_log',
    roleSummary: '915 MHz command & telemetry transceiver. Inspect signatures, sysid, and sequence IDs.',
  },
  {
    id: 'battery',
    name: 'Battery & Power',
    shortName: '4S LiPo Pack',
    defaultPanel: 'timeline',
    roleSummary: '4S LiPo distribution bus and voltage monitor across mission phases.',
  },
] as const;

export const EVIDENCE_PANELS: readonly EvidencePanelMeta[] = [
  {
    id: 'flight_path',
    shortcut: '1',
    label: 'Flight Path & Altitude',
    shortLabel: 'Flight Path',
    description: '2D ENU trajectory (Reference vs GPS) and Barometric vs GPS altitude profiles.',
  },
  {
    id: 'gps_imu',
    shortcut: '2',
    label: 'GPS & IMU Sensor Consistency',
    shortLabel: 'GPS / IMU Check',
    description: 'GPS distance from the simulated reference track, horizontal velocity, and gyro-vs-accelerometer attitude check.',
  },
  {
    id: 'message_log',
    shortcut: '3',
    label: 'MAVLink Message Log',
    shortLabel: 'MAVLink Log',
    description: 'Command frames, cryptographic signing verification, and sequence monotonicity.',
  },
  {
    id: 'vibration',
    shortcut: '4',
    label: 'Vibration & Motor PWM',
    shortLabel: 'Vibration / PWM',
    description: 'Synthetic full-log spectrum and real-time M1–M4 motor command saturation.',
  },
  {
    id: 'timeline',
    shortcut: '5',
    label: 'Event Timeline',
    shortLabel: 'Timeline',
    description: 'Chronological flight controller state transitions, alerts, and impact markers.',
  },
] as const;

export const CAUSES: readonly CauseMeta[] = [
  {
    id: 'gps_spoofing',
    label: 'GPS Spoofing',
    shortLabel: 'GPS Spoof',
    summary: 'Counterfeit GNSS signals pull reported position/altitude away from true inertial motion.',
  },
  {
    id: 'command_injection',
    label: 'Command Injection',
    shortLabel: 'Cmd Injection',
    summary: 'Unauthorized or unsigned MAVLink commands hijack mode or attitude targets mid-flight.',
  },
  {
    id: 'mechanical_fault',
    label: 'Mechanical Fault',
    shortLabel: 'Mech Fault',
    summary: 'Physical rotor/motor failure causes harmonic vibration spikes and single-motor PWM saturation.',
  },
  {
    id: 'sensor_attack',
    label: 'Sensor Attack',
    shortLabel: 'Sensor Attack',
    summary: 'Acoustic resonance targets MEMS gyroscope aliasing, corrupting attitude estimation.',
  },
] as const;

export function getSubsystemMeta(id: ComponentId): SubsystemMeta {
  const found = SUBSYSTEMS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown subsystem: ${id}`);
  }
  return found;
}

export function getPanelMeta(id: EvidencePanelId): EvidencePanelMeta {
  const found = EVIDENCE_PANELS.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown evidence panel: ${id}`);
  }
  return found;
}

export function getCauseMeta(id: CauseId): CauseMeta {
  const found = CAUSES.find((item) => item.id === id);
  if (!found) {
    throw new Error(`Unknown cause: ${id}`);
  }
  return found;
}
