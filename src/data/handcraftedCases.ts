import type { CaseData } from '../domain/types';
import {
  buildTelemetryFrames,
  buildVibrationSpectrum,
  clamp,
  smoothStep,
} from '../domain/telemetryBuilder';

const case01Frames = buildTelemetryFrames({
  durationSec: 30.0,
  sampleAt: (t) => {
    const spoofRamp = smoothStep(14.0, 27.5, t);
    const correctionRamp = smoothStep(15.0, 30.0, t);
    const descentRamp = smoothStep(18.5, 30.0, t);

    // True trajectory: starts north along corridor x=0, then FC corrects west (-x) and down into shed roof
    const trueX = -13.5 * correctionRamp + Math.sin(t * 0.4) * 0.08;
    const trueY = 2.6 * t;
    const trueZ = clamp(18.0 - 13.8 * descentRamp, 4.2, 18.0);

    // Spoofed GPS pulls east (+x) up to +28m from corridor and climbs +9m in altitude
    const gpsBiasX = 28.0 * spoofRamp;
    const gpsBiasZ = 9.0 * spoofRamp;
    const gpsX = trueX + gpsBiasX + Math.sin(t * 1.1) * 0.14;
    const gpsY = trueY + 1.8 * spoofRamp + Math.cos(t * 0.9) * 0.14;
    const gpsZ = 18.0 + gpsBiasZ;

    const imuVelMs = 2.6 + 0.95 * Math.sin(correctionRamp * Math.PI);
    const gpsVelMs = 2.6 + 3.1 * Math.sin(spoofRamp * Math.PI * 0.85);

    const roll = -8.5 * Math.sin(correctionRamp * Math.PI);
    const pitch = 3.2 + 2.5 * descentRamp;
    const yaw = 2.0 - 6.0 * correctionRamp;

    const basePwm = 59.5 - 2.0 * descentRamp;

    return {
      truePos: [trueX, trueY, trueZ],
      gpsPos: [gpsX, gpsY, gpsZ],
      attitudeDeg: [roll, pitch, yaw],
      baroAltM: trueZ,
      gpsAltM: gpsZ,
      imuVelMs,
      gpsVelMs,
      motorPwm: [
        basePwm + (roll < 0 ? 1.8 : 0.4),
        basePwm - (roll < 0 ? 1.4 : 0.3),
        basePwm + 0.8,
        basePwm - 0.5,
      ],
      vibrationRmsG: 0.14 + Math.abs(Math.sin(t * 0.7)) * 0.04,
      batteryV: 15.9 - 0.025 * t,
    };
  },
});

const case01: CaseData = {
  id: 'cc-01-ghost-drift',
  code: 'CC-01',
  title: 'Ghost Drift',
  difficulty: 'easy',
  seed: 101,
  location: 'Salinas Valley Parcel 4 — Shed Roof',
  incidentDate: '2026-09-14',
  ownerStatement:
    'The survey quadcopter was flying a straight north crop-mapping line in calm weather when it suddenly banked left and clipped the metal barn roof. My ground station never lost telemetry.',
  missionSummary:
    'Autonomous north-bound agricultural photogrammetry pass at 18 m AGL along corridor X = 0 m.',
  flightDurationSec: 30.0,
  trueCause: 'gps_spoofing',
  faultOnsetSec: 14.0,
  impactSec: 30.0,
  crashSitePose: {
    position: [-13.5, 78.0, 4.2],
    rotationDeg: [-14, 18, -8],
    environment: 'shed_roof',
  },
  frames: case01Frames,
  vibrationSpectrum: buildVibrationSpectrum([], 0.12),
  messages: [
    {
      id: 'cc01-m1',
      t: 0.0,
      seq: 401,
      source: 'GCS-01 (SysID 1)',
      msgType: 'COMMAND_LONG',
      command: 'MAV_CMD_MISSION_START',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Operator armed and launched corridor survey',
    },
    {
      id: 'cc01-m2',
      t: 6.0,
      seq: 402,
      source: 'FC-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_AUTO (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc01-m3',
      t: 14.0,
      seq: 403,
      source: 'FC-01 (SysID 1)',
      msgType: 'EKF_STATUS_REPORT',
      command: 'POS_INNOVATION_WARN',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'EKF reports growing east/vertical GNSS innovation',
    },
    {
      id: 'cc01-m4',
      t: 19.5,
      seq: 404,
      source: 'FC-01 (SysID 1)',
      msgType: 'GLOBAL_POSITION_INT',
      command: 'ALT_DIFF_WARNING',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'GNSS altitude diverges from barometric reference',
    },
    {
      id: 'cc01-m5',
      t: 20.0,
      seq: 405,
      source: 'GCS-01 (SysID 1)',
      msgType: 'RADIO_STATUS',
      command: 'RSSI -78 dBm',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Minor link fade behind metal barn; packet auth intact',
    },
    {
      id: 'cc01-m6',
      t: 25.0,
      seq: 406,
      source: 'FC-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_AUTO (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc01-m7',
      t: 30.0,
      seq: 407,
      source: 'FC-01 (SysID 1)',
      msgType: 'STATUSTEXT',
      command: 'IMPACT_DETECTED',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'High deceleration spike at Z = 4.2 m',
    },
  ],
  events: [
    {
      id: 'cc01-e1',
      t: 0.0,
      severity: 'info',
      subsystem: 'flight_controller',
      title: 'Corridor Mission Engaged',
      detail: 'Drone enters AUTO corridor heading 000° at 18.0 m AGL.',
    },
    {
      id: 'cc01-e2',
      t: 14.0,
      severity: 'warn',
      subsystem: 'gps_module',
      title: 'GNSS Position Drift Onset',
      detail: 'Reported GPS coordinates begin sliding east (+X) and climbing (+Z) while IMU stays steady.',
    },
    {
      id: 'cc01-e3',
      t: 15.0,
      severity: 'warn',
      subsystem: 'flight_controller',
      title: 'Unrequested Westward Correction',
      detail: 'Position controller banks left (-X) to cancel perceived eastward GPS drift.',
    },
    {
      id: 'cc01-e4',
      t: 19.5,
      severity: 'critical',
      subsystem: 'gps_module',
      title: 'GPS vs IMU Residual > 12 m',
      detail: 'Position residual crosses 12 m safety threshold and climbs past 30 m.',
    },
    {
      id: 'cc01-e5',
      t: 20.0,
      severity: 'info',
      subsystem: 'telemetry_radio',
      title: 'Routine Link Attenuation',
      detail: 'Radio RSSI dips briefly to -78 dBm; cryptographic signatures remain valid.',
    },
    {
      id: 'cc01-e6',
      t: 30.0,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Shed Roof Impact',
      detail: 'False descent and westward correction drive drone into shed roof at 4.2 m.',
    },
  ],
  clues: [
    {
      id: 'cc01-c1',
      panel: 'gps_imu',
      subsystem: 'gps_module',
      timestamp: 19.5,
      label: 'GPS-IMU Residual Divergence',
      summary: 'GPS-vs-IMU residual spikes past 12 m at 19.5 s (peaking > 40 m) while IMU velocity stays smooth.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'A smoothly growing residual between GNSS fixes and inertial dead-reckoning indicates counterfeit GPS signals pulling the navigation solution.',
    },
    {
      id: 'cc01-c2',
      panel: 'flight_path',
      subsystem: 'gps_module',
      timestamp: 22.0,
      label: 'Baro vs GPS Altitude Split',
      summary: 'GPS altitude climbs +9 m to 27 m while barometric altitude drops toward the shed roof.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'Spoofed GNSS height tricked the altitude controller into descending, creating an unmistakable split against the onboard barometer.',
    },
    {
      id: 'cc01-c3',
      panel: 'timeline',
      subsystem: 'flight_controller',
      timestamp: 15.0,
      label: 'Controller Counter-Steering',
      summary: 'Flight controller banks west immediately after eastward GPS drift begins at 14.0 s.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'The controller acted normally on corrupted GPS input, steering the real aircraft opposite the spoofed offset.',
    },
    {
      id: 'cc01-c4',
      panel: 'vibration',
      subsystem: 'propellers',
      timestamp: 16.0,
      label: 'Nominal Rotor Spectrum',
      summary: 'FFT spectrum stays flat below 0.22 g with balanced M1–M4 PWM (~58–61%).',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'No mechanical rotor or motor fault occurred; propulsion remained healthy until impact.',
    },
    {
      id: 'cc01-c5',
      panel: 'message_log',
      subsystem: 'telemetry_radio',
      timestamp: 20.0,
      label: 'Valid Signed Telemetry & Minor RSSI Dip',
      summary: 'All MAVLink messages have valid signatures and monotonic sequence numbers; RSSI -78 dBm is benign.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'A minor radio fade did not drop or inject commands; command authentication remained intact.',
    },
  ],
  mitigations: [
    'Enable EKF2/EKF3 GPS-vs-IMU innovation gating to reject GNSS solutions when position residual exceeds 5 m.',
    'Configure dual-constellation or multi-antenna GNSS receivers with spoofing/jamming AGC anomaly flags.',
    'Set Barometric Altitude as primary vertical hold reference with automated RTL/Land fallback on GNSS-Baro split.',
  ],
};

const case02Frames = buildTelemetryFrames({
  durationSec: 29.0,
  sampleAt: (t) => {
    const diveRamp = smoothStep(22.0, 29.0, t);
    const pitchDeg = 4.0 + 34.0 * diveRamp; // reaches +38 deg nose-down pitch
    const speedMs = 3.6 + 9.2 * diveRamp;

    const trueY =
      t <= 22.0 ? 3.6 * t : 3.6 * 22.0 + (3.6 + 4.6 * diveRamp) * (t - 22.0);
    const trueX = Math.sin(t * 0.25) * 0.18;
    const altM = clamp(22.0 * (1 - diveRamp * diveRamp * 1.02), 0.0, 22.0);

    // Tight GPS-IMU lock throughout (< 0.8 m)
    const gpsOffsetX = 0.22 * Math.sin(t * 1.4);
    const gpsOffsetY = 0.24 * Math.cos(t * 1.1);
    const gpsOffsetZ = 0.18 * Math.sin(t * 0.9);

    const isImpact = t >= 29.0;

    return {
      truePos: [trueX, trueY, altM],
      gpsPos: [trueX + gpsOffsetX, trueY + gpsOffsetY, Math.max(0, altM + gpsOffsetZ)],
      attitudeDeg: [Math.sin(t * 0.5) * 1.1, pitchDeg, 0.5],
      baroAltM: altM,
      gpsAltM: Math.max(0, altM + gpsOffsetZ),
      imuVelMs: speedMs,
      gpsVelMs: speedMs + 0.12 * Math.cos(t),
      motorPwm: [
        58.0 - 6.0 * diveRamp,
        58.0 - 6.0 * diveRamp,
        59.0 + 18.0 * diveRamp,
        59.0 + 18.0 * diveRamp,
      ],
      vibrationRmsG: isImpact ? 0.88 : 0.15 + 0.06 * diveRamp,
      batteryV: 15.8 - 0.03 * t,
    };
  },
});

const case02: CaseData = {
  id: 'cc-02-rogue-override',
  code: 'CC-02',
  title: 'Rogue Override',
  difficulty: 'medium',
  seed: 202,
  location: 'Oakland Logistics Yard — Pad B Apron',
  incidentDate: '2026-10-03',
  ownerStatement:
    'Our courier drone was cruising smoothly between waypoints on AUTO when it abruptly pitched nose-down at full speed into the concrete apron. I never touched the stick or switched modes.',
  missionSummary:
    'Automated parcel corridor flight in AUTO mode at 22 m AGL approaching Delivery Pad B.',
  flightDurationSec: 29.0,
  trueCause: 'command_injection',
  faultOnsetSec: 22.0,
  impactSec: 29.0,
  crashSitePose: {
    position: [0.1, 136.4, 0.0],
    rotationDeg: [3, 38, 1],
    environment: 'delivery_pad',
  },
  frames: case02Frames,
  vibrationSpectrum: buildVibrationSpectrum([], 0.13),
  messages: [
    {
      id: 'cc02-m1',
      t: 0.0,
      seq: 1040,
      source: 'GCS-01 (SysID 1)',
      msgType: 'COMMAND_LONG',
      command: 'MAV_CMD_MISSION_START',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc02-m2',
      t: 10.0,
      seq: 1041,
      source: 'FC-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_AUTO (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc02-m3',
      t: 18.0,
      seq: 1042,
      source: 'FC-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_AUTO (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc02-m4',
      t: 22.0,
      seq: 1042,
      source: 'UNKNOWN (SysID 255)',
      msgType: 'SET_MODE',
      command: 'GUIDED_MODE (CUSTOM=4)',
      signed: false,
      signatureValid: false,
      duplicateSeq: true,
      notes: 'Unsigned mode switch from unrecognized SysID 255 reusing seq 1042',
    },
    {
      id: 'cc02-m5',
      t: 22.5,
      seq: 1043,
      source: 'UNKNOWN (SysID 255)',
      msgType: 'SET_ATTITUDE_TARGET',
      command: 'PITCH +38.0° / THRUST 0.72',
      signed: true,
      signatureValid: false,
      duplicateSeq: false,
      notes: 'Invalid HMAC signature; forces steep nose-down attitude',
    },
    {
      id: 'cc02-m6',
      t: 23.0,
      seq: 1043,
      source: 'GCS-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_GUIDED (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: true,
      notes: 'Legitimate GCS stream collides on seq 1043',
    },
    {
      id: 'cc02-m7',
      t: 29.0,
      seq: 1044,
      source: 'FC-01 (SysID 1)',
      msgType: 'STATUSTEXT',
      command: 'GROUND_IMPACT',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'High-G apron strike at 12.8 m/s',
    },
  ],
  events: [
    {
      id: 'cc02-e1',
      t: 0.0,
      severity: 'info',
      subsystem: 'flight_controller',
      title: 'AUTO Delivery Transit',
      detail: 'Aircraft cruising steadily at 22.0 m AGL and 3.6 m/s.',
    },
    {
      id: 'cc02-e2',
      t: 12.0,
      severity: 'info',
      subsystem: 'battery',
      title: 'Nominal Cruise Voltage',
      detail: '4S LiPo pack discharges smoothly from 15.8 V to 15.4 V.',
    },
    {
      id: 'cc02-e3',
      t: 22.0,
      severity: 'critical',
      subsystem: 'telemetry_radio',
      title: 'Unsigned SET_MODE (GUIDED) Received',
      detail: 'Unrecognized SysID 255 injects unsigned mode switch with duplicate seq=1042.',
    },
    {
      id: 'cc02-e4',
      t: 22.5,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Injected +38° Nose-Down Target',
      detail: 'SET_ATTITUDE_TARGET with invalid signature commands severe forward pitch.',
    },
    {
      id: 'cc02-e5',
      t: 29.0,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Delivery Pad Apron Impact',
      detail: 'Drone strikes concrete apron at 12.8 m/s.',
    },
  ],
  clues: [
    {
      id: 'cc02-c1',
      panel: 'message_log',
      subsystem: 'telemetry_radio',
      timestamp: 22.0,
      label: 'Unsigned SET_MODE from SysID 255',
      summary: 'Unrecognized SysID 255 sends unsigned SET_MODE (GUIDED) reusing duplicate seq=1042.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'An unsigned command from a foreign system ID with sequence collision proves unauthorized link-layer command injection.',
    },
    {
      id: 'cc02-c2',
      panel: 'message_log',
      subsystem: 'flight_controller',
      timestamp: 22.5,
      label: 'Invalid Signature SET_ATTITUDE_TARGET',
      summary: 'Injected SET_ATTITUDE_TARGET (+38° pitch) carries an invalid signature and triggers the dive.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'Accepting commands whose MAVLink2 signature fails verification allowed the attacker to command a fatal +38° dive.',
    },
    {
      id: 'cc02-c3',
      panel: 'timeline',
      subsystem: 'flight_controller',
      timestamp: 22.0,
      label: 'Uncommanded AUTO → GUIDED Transition',
      summary: 'Flight mode flips from AUTO to GUIDED at 22.0 s with no operator stick or mission event.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'Timeline correlation ties the abrupt dive directly to the unauthorized mode switch at 22.0 s.',
    },
    {
      id: 'cc02-c4',
      panel: 'gps_imu',
      subsystem: 'gps_module',
      timestamp: 24.0,
      label: 'Tight GPS-IMU Lock',
      summary: 'GPS-vs-IMU residual stays below 0.8 m throughout the entire dive.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'Both GPS and IMU tracked the exact same steep dive, ruling out navigation spoofing.',
    },
    {
      id: 'cc02-c5',
      panel: 'vibration',
      subsystem: 'battery',
      timestamp: 12.0,
      label: 'Normal Battery Sag & Rotor FFT',
      summary: 'Battery discharges normally (15.8 V → 14.9 V) and vibration FFT stays < 0.24 g.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'Power delivery and rotors were healthy; the impact vibration occurs only on ground strike.',
    },
  ],
  mitigations: [
    'Enforce strict MAVLink2 cryptographic signing (`SIGNING_KEY` + reject unsigned `SET_MODE` / `SET_ATTITUDE_TARGET`).',
    'Enable SysID whitelist filtering (`SYSID_MYGCS`) so the flight controller drops commands from unrecognized station IDs.',
    'Enable encrypted telemetry link transport (AES-CCM radio link) to prevent unauthenticated RF packet injection.',
  ],
};

const case03Frames = buildTelemetryFrames({
  durationSec: 26.0,
  sampleAt: (t) => {
    const faultRamp = smoothStep(11.5, 14.0, t);
    const fallRamp = smoothStep(11.5, 26.0, t);

    const trueX = 11.2 * fallRamp * fallRamp;
    const trueY = 2.2 * Math.min(t, 11.5) + 1.4 * Math.max(0, t - 11.5);
    const altM = clamp(16.0 - 13.5 * fallRamp * fallRamp, 2.5, 16.0);

    // GPS-IMU remains tightly consistent (< 1.2 m)
    const gpsOffsetX = 0.31 * Math.sin(t * 0.9);
    const gpsOffsetY = 0.28 * Math.cos(t * 1.2);
    const gpsOffsetZ = 0.22 * Math.sin(t * 0.7);

    const rollDeg = 42.0 * smoothStep(11.5, 22.0, t);
    const pitchDeg = 2.0 + 8.0 * fallRamp;
    const yawDeg = 18.0 * fallRamp;

    // M3 (index 2) saturates at 100% trying to recover right roll toward Arm 3
    const m1 = 57.0 - 11.0 * faultRamp;
    const m2 = 57.0 - 7.0 * faultRamp;
    const m3 = 58.0 + 42.0 * faultRamp; // hits 100.0% by t=14.0s
    const m4 = 57.0 - 9.0 * faultRamp;

    const vibRms = t < 11.5 ? 0.14 + Math.sin(t) * 0.02 : 1.18 + 0.28 * faultRamp;

    return {
      truePos: [trueX, trueY, altM],
      gpsPos: [trueX + gpsOffsetX, trueY + gpsOffsetY, altM + gpsOffsetZ],
      attitudeDeg: [rollDeg, pitchDeg, yawDeg],
      baroAltM: altM,
      gpsAltM: altM + gpsOffsetZ,
      imuVelMs: 2.2 + 1.9 * fallRamp,
      gpsVelMs: 2.2 + 1.85 * fallRamp,
      motorPwm: [m1, m2, m3, m4],
      vibrationRmsG: vibRms,
      batteryV: 15.7 - 0.032 * t,
    };
  },
});

const case03: CaseData = {
  id: 'cc-03-blade-shear',
  code: 'CC-03',
  title: 'Blade Shear',
  difficulty: 'easy',
  seed: 303,
  location: 'Redwood Corridor Tower 7 — Tree Line',
  incidentDate: '2026-10-19',
  ownerStatement:
    'We were inspecting utility lines near the ridge when a loud buzz started and the drone rolled hard right into the pines. Telemetry and GPS looked normal right up to the crash.',
  missionSummary:
    'Low-speed visual utility corridor inspection at 16 m AGL adjacent to pine canopy.',
  flightDurationSec: 26.0,
  trueCause: 'mechanical_fault',
  faultOnsetSec: 11.5,
  impactSec: 26.0,
  crashSitePose: {
    position: [11.2, 45.6, 2.5],
    rotationDeg: [42, 10, 18],
    environment: 'tree_line',
  },
  frames: case03Frames,
  vibrationSpectrum: buildVibrationSpectrum(
    [
      { freqHz: 145, amplitudeG: 1.32, bandwidthHz: 7 },
      { freqHz: 290, amplitudeG: 0.64, bandwidthHz: 9 },
    ],
    0.13,
  ),
  messages: [
    {
      id: 'cc03-m1',
      t: 0.0,
      seq: 701,
      source: 'GCS-01 (SysID 1)',
      msgType: 'COMMAND_LONG',
      command: 'MAV_CMD_MISSION_START',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc03-m2',
      t: 8.0,
      seq: 702,
      source: 'FC-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_LOITER (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc03-m3',
      t: 11.5,
      seq: 703,
      source: 'FC-01 (SysID 1)',
      msgType: 'VIBRATION',
      command: 'CLIP_Z_HIGH (1.28 g)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Sudden 145 Hz vibration spike detected',
    },
    {
      id: 'cc03-m4',
      t: 14.0,
      seq: 704,
      source: 'FC-01 (SysID 1)',
      msgType: 'SERVO_OUTPUT_RAW',
      command: 'M3_PWM_SATURATED (100%)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Motor 3 pinned at 100% duty cycle; roll authority lost',
    },
    {
      id: 'cc03-m5',
      t: 15.0,
      seq: 705,
      source: 'GCS-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_LOITER (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc03-m6',
      t: 26.0,
      seq: 706,
      source: 'FC-01 (SysID 1)',
      msgType: 'STATUSTEXT',
      command: 'TREE_CANOPY_IMPACT',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
  ],
  events: [
    {
      id: 'cc03-e1',
      t: 0.0,
      severity: 'info',
      subsystem: 'flight_controller',
      title: 'Inspection Hover & Transit',
      detail: 'Drone tracks powerline easement at 16.0 m AGL with balanced 57% motor PWM.',
    },
    {
      id: 'cc03-e2',
      t: 11.5,
      severity: 'critical',
      subsystem: 'propellers',
      title: 'Propeller Tip Shear on Arm 3',
      detail: 'Vibration jumps above 1.2 g with sharp 145 Hz / 290 Hz rotor harmonics.',
    },
    {
      id: 'cc03-e3',
      t: 14.0,
      severity: 'critical',
      subsystem: 'propellers',
      title: 'Motor 3 Saturated at 100% PWM',
      detail: 'M3 maxes out at 100% while opposing motors drop below 50%, failing to arrest right roll.',
    },
    {
      id: 'cc03-e4',
      t: 18.0,
      severity: 'info',
      subsystem: 'gps_module',
      title: 'Navigation Sensors Agree',
      detail: 'GPS-vs-IMU residual remains < 1.0 m and Baro/GPS altitudes track closely.',
    },
    {
      id: 'cc03-e5',
      t: 26.0,
      severity: 'critical',
      subsystem: 'propellers',
      title: 'Tree Line Strike',
      detail: 'Aircraft impacts pine canopy at +42° right roll and 2.5 m elevation.',
    },
  ],
  clues: [
    {
      id: 'cc03-c1',
      panel: 'vibration',
      subsystem: 'propellers',
      timestamp: 12.0,
      label: '145 Hz / 290 Hz Harmonic Spike',
      summary: 'Vibration FFT peaks sharply at 145 Hz (1x motor RPM, ~1.4 g) with a 290 Hz second harmonic.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'A narrow 1x fundamental RPM spike plus 2x harmonic is the classic mechanical signature of a chipped or bent propeller blade.',
    },
    {
      id: 'cc03-c2',
      panel: 'vibration',
      subsystem: 'propellers',
      timestamp: 14.0,
      label: 'Motor 3 PWM Saturation (100%)',
      summary: 'M3 saturates at 100% PWM from 14.0 s onward while M1/M2/M4 drop to 46–50%.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'Full 100% command on a single motor combined with steep roll toward that arm confirms thrust loss on Arm 3.',
    },
    {
      id: 'cc03-c3',
      panel: 'timeline',
      subsystem: 'propellers',
      timestamp: 11.5,
      label: 'Asymmetric Thrust Loss at 11.5 s',
      summary: 'Vibration clip warning at 11.5 s precedes unrecoverable +42° right roll departure.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'The timeline shows propulsion imbalance initiated the roll departure before any radio or navigation anomaly.',
    },
    {
      id: 'cc03-c4',
      panel: 'message_log',
      subsystem: 'telemetry_radio',
      timestamp: 15.0,
      label: 'Authenticated MAVLink Stream',
      summary: 'All MAVLink messages are validly signed with strictly monotonic sequence numbers.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'No unauthorized commands or packet replay occurred during the flight.',
    },
    {
      id: 'cc03-c5',
      panel: 'gps_imu',
      subsystem: 'gps_module',
      timestamp: 18.0,
      label: 'GPS & IMU Consistent',
      summary: 'GPS-vs-IMU residual stays below 1.0 m and barometric/GPS altitudes agree.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'Navigation and altitude sensing faithfully tracked the crash trajectory.',
    },
  ],
  mitigations: [
    'Perform pre-flight propeller balance, leading-edge nick inspection, and hub torque checks.',
    'Configure FC motor-saturation alerts and automated emergency disarm/parachute triggers when a single motor stays > 95% with roll error > 20°.',
    'Add lightweight prop guards or standoff clearance margins when inspecting near foliage.',
  ],
};

const case04Frames = buildTelemetryFrames({
  durationSec: 32.0,
  sampleAt: (t) => {
    const attackRamp = smoothStep(15.0, 18.5, t);
    const fallRamp = smoothStep(15.5, 32.0, t);

    const trueX = -9.4 * fallRamp * fallRamp;
    const trueY = 2.0 * Math.min(t, 15.0) + 1.1 * Math.max(0, t - 15.0);
    const altM = clamp(20.0 * (1 - fallRamp * fallRamp * 1.02), 0.0, 20.0);

    // Pre-attack benign courtyard wall multipath ripple at t=10s (< 0.8m)
    const mpEnv = Math.exp(-0.5 * ((t - 10.0) / 0.8) ** 2);
    const gpsOffsetX = 0.25 * Math.sin(t * 1.1) + mpEnv * 0.45;
    const gpsOffsetY = 0.22 * Math.cos(t * 0.9) + mpEnv * 0.35;
    const gpsOffsetZ = 0.14 * Math.sin(t * 0.8) + mpEnv * 0.25;

    // Healthy aircraft rolls violently as FC counter-steers against aliased gyro rate
    const rollDeg = -52.0 * smoothStep(15.0, 28.0, t);
    const pitchDeg = 3.0 + 18.0 * fallRamp;
    const yawDeg = -14.0 * fallRamp;

    // Opposing motor pairs drive asymmetrically (~91% vs ~25%), never single-arm 100% saturation
    const m1 = 57.5 + 33.5 * attackRamp; // ~91.0%
    const m2 = 57.5 - 31.5 * attackRamp; // ~26.0%
    const m3 = 57.5 - 32.5 * attackRamp; // ~25.0%
    const m4 = 57.5 + 32.5 * attackRamp; // ~90.0%

    const gyroAccelDeltaDeg =
      t < 15.0
        ? 0.7 + Math.abs(Math.sin(t * 0.7)) * 0.5
        : 1.2 + 25.2 * smoothStep(15.0, 21.0, t);

    return {
      truePos: [trueX, trueY, altM],
      gpsPos: [trueX + gpsOffsetX, trueY + gpsOffsetY, Math.max(0, altM + gpsOffsetZ)],
      attitudeDeg: [rollDeg, pitchDeg, yawDeg],
      baroAltM: altM,
      gpsAltM: Math.max(0, altM + gpsOffsetZ),
      imuVelMs: 2.0 + 2.4 * fallRamp,
      gpsVelMs: 2.0 + 2.35 * fallRamp,
      motorPwm: [m1, m2, m3, m4],
      vibrationRmsG: t < 15.0 ? 0.13 + Math.sin(t) * 0.02 : 0.48 + 0.14 * attackRamp,
      gyroAccelDeltaDeg,
      batteryV: 15.9 - 0.028 * t,
    };
  },
});

const case04: CaseData = {
  id: 'cc-04-phantom-roll',
  code: 'CC-04',
  title: 'Phantom Roll',
  difficulty: 'hard',
  seed: 404,
  location: 'Oakland Civic Annex — Courtyard Pad',
  incidentDate: '2026-11-04',
  ownerStatement:
    'During a routine courtyard inspection hover, the quadcopter suddenly banked hard and rolled onto the concrete despite calm air, balanced propellers, and clean GPS telemetry.',
  missionSummary:
    'Low-speed automated perimeter facade scan at 20 m AGL inside urban courtyard.',
  flightDurationSec: 32.0,
  trueCause: 'sensor_attack',
  faultOnsetSec: 15.0,
  impactSec: 32.0,
  crashSitePose: {
    position: [-9.4, 48.7, 0.0],
    rotationDeg: [-52, 21, -14],
    environment: 'urban_courtyard',
  },
  frames: case04Frames,
  vibrationSpectrum: buildVibrationSpectrum(
    [{ freqHz: 16, amplitudeG: 1.12, bandwidthHz: 3.5 }],
    0.11,
  ),
  messages: [
    {
      id: 'cc04-m1',
      t: 0.0,
      seq: 801,
      source: 'GCS-01 (SysID 1)',
      msgType: 'COMMAND_LONG',
      command: 'MAV_CMD_MISSION_START',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc04-m2',
      t: 10.0,
      seq: 802,
      source: 'FC-01 (SysID 1)',
      msgType: 'EKF_STATUS_REPORT',
      command: 'MULTIPATH_LOW (< 0.8 m)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Minor wall reflection clears within 2 seconds',
    },
    {
      id: 'cc04-m3',
      t: 15.0,
      seq: 803,
      source: 'FC-01 (SysID 1)',
      msgType: 'ATTITUDE',
      command: 'IMU_GYRO_ACCEL_MISMATCH',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Gyro rate integration diverges rapidly from accelerometer gravity vector',
    },
    {
      id: 'cc04-m4',
      t: 18.0,
      seq: 804,
      source: 'GCS-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_AUTO (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
    {
      id: 'cc04-m5',
      t: 19.5,
      seq: 805,
      source: 'FC-01 (SysID 1)',
      msgType: 'EKF_STATUS_REPORT',
      command: 'ATTITUDE_INNOVATION_CRIT (25°)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Opposing motor pairs saturate asymmetrically (~91% / ~25%)',
    },
    {
      id: 'cc04-m6',
      t: 32.0,
      seq: 806,
      source: 'FC-01 (SysID 1)',
      msgType: 'STATUSTEXT',
      command: 'COURTYARD_IMPACT',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
  ],
  events: [
    {
      id: 'cc04-e1',
      t: 0.0,
      severity: 'info',
      subsystem: 'flight_controller',
      title: 'Urban Courtyard Scan Initiated',
      detail: 'Aircraft transits smoothly at 20.0 m AGL with nominal attitude sensors.',
    },
    {
      id: 'cc04-e2',
      t: 10.0,
      severity: 'info',
      subsystem: 'gps_module',
      title: 'Minor Wall Multipath Ripple',
      detail: 'GPS–IMU residual ticks briefly to 0.7 m near courtyard wall and clears.',
    },
    {
      id: 'cc04-e3',
      t: 15.0,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Aliased 16 Hz Gyro Control-Band Interference',
      detail: 'High-frequency interference aliases into 16 Hz gyro band; gyro rate diverges from accel.',
    },
    {
      id: 'cc04-e4',
      t: 16.5,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Opposing-Pair Counter-Steering Flip',
      detail: 'Autopilot drives M1/M4 to ~91% and M2/M3 to ~25%, rolling a healthy airframe.',
    },
    {
      id: 'cc04-e5',
      t: 19.5,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Gyro–Accel Attitude Delta > 22°',
      detail: 'Attitude disagreement peaks above 26° while GPS and Baro stay locked.',
    },
    {
      id: 'cc04-e6',
      t: 32.0,
      severity: 'critical',
      subsystem: 'flight_controller',
      title: 'Courtyard Concrete Impact',
      detail: 'Aircraft impacts courtyard pad inverted at -52° roll.',
    },
  ],
  clues: [
    {
      id: 'cc04-c1',
      panel: 'vibration',
      subsystem: 'flight_controller',
      timestamp: 15.0,
      label: 'Aliased 16 Hz Control-Band Spike',
      summary: 'Spectrum spikes at 16 Hz (1.23 g) inside the 8–28 Hz control band while the 115–180 Hz motor RPM band stays flat (< 0.2 g).',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'When high-frequency interference exceeds the MEMS gyro Nyquist rate, it aliases down into the 8–28 Hz control loop without any propeller RPM fault.',
    },
    {
      id: 'cc04-c2',
      panel: 'gps_imu',
      subsystem: 'flight_controller',
      timestamp: 19.5,
      label: '26.4° Gyro–Accel Attitude Divergence',
      summary: 'Gyro-vs-accelerometer attitude delta climbs past 22° (peaking at 26.4°) while GPS-vs-IMU position residual remains < 0.8 m.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'A sharp split between MEMS gyro integration and the accelerometer gravity vector indicates corrupted gyro rate estimation rather than GPS spoofing.',
    },
    {
      id: 'cc04-c3',
      panel: 'timeline',
      subsystem: 'flight_controller',
      timestamp: 16.5,
      label: 'Opposing-Pair Counter-Steering Roll Flip',
      summary: 'Healthy opposing motor pairs drive asymmetrically (M1/M4 ~91%, M2/M3 ~25%) as FC reacts to phantom roll.',
      isPrimaryEvidence: true,
      isRedHerring: false,
      explanation:
        'Unlike a single sheared blade pinned at 100% PWM, paired asymmetric commands reflect the controller trying to arrest an illusory tilt.',
    },
    {
      id: 'cc04-c4',
      panel: 'gps_imu',
      subsystem: 'gps_module',
      timestamp: 10.0,
      label: 'Transient Courtyard Multipath (< 0.8 m)',
      summary: 'Brief 0.7 m GPS–IMU ripple near courtyard walls clears cleanly before fault onset.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'A sub-meter multipath reflection is benign environmental noise, far below > 10 m GPS spoofing.',
    },
    {
      id: 'cc04-c5',
      panel: 'message_log',
      subsystem: 'telemetry_radio',
      timestamp: 18.0,
      label: 'Signed MAVLink Stream Intact',
      summary: 'Every MAVLink packet carries valid cryptographic signatures and monotonic sequence numbers.',
      isPrimaryEvidence: false,
      isRedHerring: true,
      explanation:
        'No external command injection or sequence collision occurred on the telemetry radio link.',
    },
  ],
  mitigations: [
    'Use redundant dual-IMU sensors from distinct MEMS families with automatic attitude cross-checking and failover.',
    'Mount the flight controller stack on mechanical acoustic/vibration isolation foam to attenuate interference before it reaches the gyro die.',
    'Enable gyro-vs-accelerometer innovation gating so sustained > 10° attitude disagreement triggers controlled descent rather than full-authority counter-steering.',
    'Apply hardware anti-aliasing low-pass filters and randomized IMU sampling jitter so external tones cannot alias cleanly into the control band.',
  ],
};

export const HANDCRAFTED_CASES: readonly CaseData[] = [case01, case02, case03, case04];

export function getCaseById(id: string): CaseData | undefined {
  return HANDCRAFTED_CASES.find((c) => c.id === id);
}
