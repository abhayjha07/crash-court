import { createPrng, type Prng } from './prng';
import {
  buildTelemetryFrames,
  buildVibrationSpectrum,
  clamp,
  roundTo,
  smoothStep,
  type SpectrumPeak,
} from './telemetryBuilder';
import type {
  CaseData,
  CauseId,
  ClueDefinition,
  Difficulty,
  EnvironmentKind,
  MavlinkMessage,
  TimelineEvent,
} from './types';

export type ActiveCauseId = CauseId;

export const ACTIVE_CAUSES: readonly ActiveCauseId[] = [
  'gps_spoofing',
  'command_injection',
  'mechanical_fault',
  'sensor_attack',
];

export const MIN_SEED = 1;
export const MAX_SEED = 999999;

export function normalizeCaseSeed(seed: number): number {
  const n = Number.isFinite(seed) ? Math.trunc(seed) : MIN_SEED;
  return clamp(n, MIN_SEED, MAX_SEED);
}

export function isProceduralCaseId(caseId: string): boolean {
  return caseId.startsWith('gen-');
}

interface SiteTemplate {
  environment: EnvironmentKind;
  locations: readonly string[];
  missions: readonly string[];
  statements: readonly string[];
}

const SITE_TEMPLATES: readonly SiteTemplate[] = [
  {
    environment: 'shed_roof',
    locations: [
      'Merced Almond Block 9 — Equipment Shed',
      'Modesto Orchard North — Metal Barn Roof',
      'Yakima Valley Parcel 12 — Packing Shed',
    ],
    missions: [
      'Automated multi-spectral crop survey pass along the orchard boundary.',
      'Pre-harvest irrigation mapping flight over row corridor Bravo.',
    ],
    statements: [
      'The aircraft was tracking its survey grid normally in light breeze, then departed its line and struck the corrugated shed roof.',
      'Everything looked routine on my tablet until the quadcopter veered off the mapping pass and hit the barn roof.',
    ],
  },
  {
    environment: 'delivery_pad',
    locations: [
      'Fresno West Depot — Apron Pad C',
      'Stockton Regional Hub — Courier Pad 2',
      'Bakersfield Logistics Park — Landing Zone A',
    ],
    missions: [
      'Automated waypoint parcel shuttle descending toward the depot landing apron.',
      'Scheduled medical sample courier leg on a pre-cleared corridor.',
    ],
    statements: [
      'The courier drone was cruising smoothly between waypoints when control went sideways right before the landing apron.',
      'We were running a standard automated shuttle leg; I never touched the manual sticks before impact on the pad.',
    ],
  },
  {
    environment: 'tree_line',
    locations: [
      'Mendocino Ridge Span 12 — Pine Edge',
      'Shasta Feeder Line 4 — Timber Corridor',
      'Cascade Easement 8 — Ridge Tree Line',
    ],
    missions: [
      'Close-range insulator and conductor inspection along the wooded ridge easement.',
      'Low-altitude vegetation clearance survey adjacent to the pine canopy.',
    ],
    statements: [
      'During a steady inspection pass along the ridge, the drone lost line and went straight into the upper pine branches.',
      'The flight started smoothly along the pole line, then the aircraft rolled off course toward the trees.',
    ],
  },
  {
    environment: 'urban_courtyard',
    locations: [
      'Alameda Municipal Annex — Courtyard Pad',
      'Sacramento Civic Yard — Test Enclosure',
      'Tacoma Harbor Pier 3 — Staging Courtyard',
    ],
    missions: [
      'Autonomous structural facade inspection inside a cleared test perimeter.',
      'Routine perimeter security patrol flight across the municipal staging yard.',
    ],
    statements: [
      'It was a textbook test flight inside the perimeter until the aircraft suddenly broke profile and crashed into the courtyard.',
      'No manual override was commanded from my console, yet the drone abruptly lost flight stability mid-leg.',
    ],
  },
];

const ADJECTIVES = [
  'Silent',
  'Phantom',
  'Crosswind',
  'Rogue',
  'Iron',
  'Amber',
  'Delta',
  'Echo',
  'Signal',
  'Vector',
  'Broken',
  'Offset',
] as const;

const NOUNS = [
  'Vector',
  'Corridor',
  'Beacon',
  'Bearing',
  'Rotor',
  'Relay',
  'Horizon',
  'Drift',
  'Pulse',
  'Track',
  'Canopy',
  'Sweep',
] as const;

function buildTitle(prng: Prng): string {
  const adj = prng.pick(ADJECTIVES);
  const noun = prng.pick(NOUNS);
  return adj === noun ? `${adj} Vector` : `${adj} ${noun}`;
}

function buildIncidentDate(prng: Prng): string {
  const month = String(prng.int(1, 11)).padStart(2, '0');
  const day = String(prng.int(1, 28)).padStart(2, '0');
  return `2026-${month}-${day}`;
}

export function generateCase(
  seedInput: number,
  difficulty: Difficulty,
  forcedCause?: ActiveCauseId,
): CaseData {
  const seed = normalizeCaseSeed(seedInput);
  const diffChar = difficulty === 'easy' ? 'E' : difficulty === 'medium' ? 'M' : 'H';
  const id = `gen-${seed}-${difficulty}`;
  const code = `GEN-${seed}-${diffChar}`;

  // Derive cause directly from seed modulo so consecutive seeds stay balanced across difficulties
  const trueCause: ActiveCauseId = forcedCause ?? ACTIVE_CAUSES[seed % ACTIVE_CAUSES.length]!;

  // Seed PRNG with both seed and difficulty tag so difficulty affects noise/red-herrings cleanly
  const diffSalt = difficulty === 'easy' ? 11 : difficulty === 'medium' ? 29 : 53;
  const prng = createPrng(seed * 97 + diffSalt);

  const site = prng.pick(SITE_TEMPLATES);
  const location = prng.pick(site.locations);
  const missionSummary = prng.pick(site.missions);
  const ownerStatement = prng.pick(site.statements);
  const title = buildTitle(prng);
  const incidentDate = buildIncidentDate(prng);

  const durationSec = prng.int(24, 38);
  const rawOnset = prng.range(8.5, Math.min(18.0, durationSec - 10.0));
  const faultOnsetSec = Math.round(rawOnset * 2) / 2;
  const impactSec = durationSec;
  const decoyTimeSec = Math.max(2.5, Math.round((faultOnsetSec - 4.0) * 2) / 2);

  const headingDeg = roundTo(prng.range(-45, 45), 1);
  const headingRad = (headingDeg * Math.PI) / 180;
  const dirE = Math.sin(headingRad);
  const dirN = Math.cos(headingRad);
  const cruiseSpeed = roundTo(prng.range(2.4, 3.8), 1);
  const cruiseAltM = prng.int(15, 30);

  // Determine benign decoys by difficulty (strictly bounded below primary fault thresholds!)
  const includeMultipathDecoy =
    trueCause !== 'gps_spoofing' && (difficulty === 'hard' || (difficulty === 'medium' && prng.chance(0.6)));
  const includeGustDecoy =
    trueCause !== 'mechanical_fault' &&
    trueCause !== 'sensor_attack' &&
    (difficulty === 'hard' || (difficulty === 'medium' && prng.chance(0.7)));
  const includeRadioDecoy =
    trueCause !== 'command_injection' && (difficulty === 'hard' || (difficulty === 'medium' && prng.chance(0.6)));
  const includeGyroTurbulenceDecoy =
    trueCause !== 'sensor_attack' && (difficulty === 'hard' || (difficulty === 'medium' && prng.chance(0.5)));

  // Cause-specific parameters
  const spoofAngle = prng.range(0, Math.PI * 2);
  const spoofDirE = Math.cos(spoofAngle);
  const spoofDirN = Math.sin(spoofAngle);
  const spoofDriftMagM = roundTo(prng.range(22, 42), 1);
  const spoofAltOffsetM = roundTo(prng.range(6.5, 13.5), 1);
  const spoofImpactAltM = roundTo(prng.range(0.5, 3.5), 1);

  const rogueSysId = prng.int(200, 254);
  const injectedMode = prng.pick(['GUIDED', 'LAND_ABORT', 'ALT_HOLD'] as const);
  const overridePitchDeg = prng.int(32, 44);
  const baseSeq = prng.int(500, 1400);

  const damagedMotorIdx = prng.int(0, 3); // 0=M1, 1=M2, 2=M3, 3=M4
  const rpmFreqHz = prng.int(120, 175);
  const rpmAmpG = roundTo(prng.range(1.15, 1.55), 2);
  const mechRollSign = damagedMotorIdx === 0 || damagedMotorIdx === 2 ? 1 : -1;
  const mechPitchSign = damagedMotorIdx === 0 || damagedMotorIdx === 1 ? 1 : -1;
  const mechImpactAltM = roundTo(prng.range(0.5, 3.0), 1);

  const aliasFreqHz = prng.pick([10, 12, 14, 16, 18, 20, 22, 24, 26] as const);
  const aliasAmpG = roundTo(prng.range(0.95, 1.35), 2);
  const sensorFlipAxis = prng.pick(['roll', 'pitch'] as const);
  const sensorFlipSign = prng.chance(0.5) ? 1 : -1;
  const sensorMaxDeltaDeg = roundTo(prng.range(21.5, 29.0), 1);
  const sensorImpactAltM = roundTo(prng.range(0.0, 2.5), 1);

  // Build Frames
  const frames = buildTelemetryFrames({
    durationSec,
    sampleAt: (t) => {
      const baseE = dirE * cruiseSpeed * t;
      const baseN = dirN * cruiseSpeed * t;
      const gustEnv = includeGustDecoy
        ? Math.exp(-0.5 * ((t - decoyTimeSec) / 0.85) ** 2)
        : 0;
      const multipathEnv = includeMultipathDecoy
        ? Math.exp(-0.5 * ((t - decoyTimeSec) / 0.8) ** 2)
        : 0;
      const gyroTurbulenceEnv = includeGyroTurbulenceDecoy
        ? Math.exp(-0.5 * ((t - decoyTimeSec) / 0.85) ** 2)
        : 0;
      const benignGyroDelta = 0.65 + Math.abs(Math.sin(t * 0.7)) * 0.55 + gyroTurbulenceEnv * 4.2;

      const multipathE = multipathEnv * 1.05;
      const multipathN = multipathEnv * 0.85;
      const multipathAlt = multipathEnv * 0.95;

      if (trueCause === 'gps_spoofing') {
        const spoofRamp = smoothStep(faultOnsetSec, durationSec - 1.5, t);
        const corrRamp = smoothStep(faultOnsetSec + 1.0, durationSec, t);
        const descRamp = smoothStep(faultOnsetSec + 2.5, durationSec, t);

        const trueE = baseE - spoofDirE * spoofDriftMagM * 0.42 * corrRamp;
        const trueN = baseN - spoofDirN * spoofDriftMagM * 0.42 * corrRamp;
        const trueAlt = clamp(
          cruiseAltM - (cruiseAltM - spoofImpactAltM) * descRamp,
          spoofImpactAltM,
          cruiseAltM,
        );

        const gpsE = trueE + spoofDirE * spoofDriftMagM * spoofRamp + Math.sin(t * 0.9) * 0.14;
        const gpsN = trueN + spoofDirN * spoofDriftMagM * spoofRamp + Math.cos(t * 1.1) * 0.14;
        const gpsAlt = cruiseAltM + spoofAltOffsetM * spoofRamp;

        const basePwm = 58 + gustEnv * 14 - descRamp * 2;

        return {
          truePos: [trueE, trueN, trueAlt],
          gpsPos: [gpsE, gpsN, gpsAlt],
          attitudeDeg: [
            -8.5 * Math.sin(corrRamp * Math.PI) + gustEnv * 3.0,
            3.0 + descRamp * 3.0,
            headingDeg - 5 * corrRamp,
          ],
          baroAltM: trueAlt,
          gpsAltM: gpsAlt,
          imuVelMs: cruiseSpeed + 0.85 * Math.sin(corrRamp * Math.PI),
          gpsVelMs: cruiseSpeed + 2.8 * Math.sin(spoofRamp * Math.PI * 0.85),
          motorPwm: [basePwm + 0.8, basePwm - 0.6, basePwm + 0.5, basePwm - 0.4],
          vibrationRmsG: 0.13 + gustEnv * 0.19 + Math.abs(Math.sin(t)) * 0.03,
          gyroAccelDeltaDeg: benignGyroDelta,
          batteryV: 15.9 - 0.025 * t,
        };
      }

      if (trueCause === 'command_injection') {
        const diveRamp = smoothStep(faultOnsetSec, durationSec, t);
        const speedMs = cruiseSpeed + 8.6 * diveRamp;
        const extraDist = t > faultOnsetSec ? 4.3 * diveRamp * (t - faultOnsetSec) : 0;

        const trueE = baseE + dirE * extraDist;
        const trueN = baseN + dirN * extraDist;
        const trueAlt = clamp(cruiseAltM * (1 - diveRamp * diveRamp * 1.02), 0.0, cruiseAltM);

        const gpsE = trueE + multipathE + Math.sin(t * 1.2) * 0.18;
        const gpsN = trueN + multipathN + Math.cos(t * 1.0) * 0.18;
        const gpsAlt = Math.max(0, trueAlt + multipathAlt + Math.sin(t * 0.8) * 0.12);

        const isImpact = t >= durationSec;
        const gustPwm = gustEnv * 13;

        return {
          truePos: [trueE, trueN, trueAlt],
          gpsPos: [gpsE, gpsN, gpsAlt],
          attitudeDeg: [
            gustEnv * 3.2 + Math.sin(t * 0.5) * 1.0,
            4.0 + (overridePitchDeg - 4.0) * diveRamp,
            headingDeg,
          ],
          baroAltM: trueAlt,
          gpsAltM: gpsAlt,
          imuVelMs: speedMs,
          gpsVelMs: speedMs + 0.12 * Math.cos(t),
          motorPwm: [
            57 - 5 * diveRamp + gustPwm,
            57 - 5 * diveRamp + gustPwm,
            58 + 16 * diveRamp + gustPwm,
            58 + 16 * diveRamp + gustPwm,
          ],
          vibrationRmsG: isImpact ? 0.82 : 0.14 + gustEnv * 0.19 + 0.05 * diveRamp,
          gyroAccelDeltaDeg: benignGyroDelta,
          batteryV: 15.8 - 0.028 * t,
        };
      }

      if (trueCause === 'mechanical_fault') {
        const faultRamp = smoothStep(faultOnsetSec, faultOnsetSec + 2.5, t);
        const fallRamp = smoothStep(faultOnsetSec, durationSec, t);

        const trueE = baseE + mechRollSign * 10.5 * fallRamp * fallRamp;
        const trueN =
          dirN * cruiseSpeed * Math.min(t, faultOnsetSec) +
          dirN * (cruiseSpeed * 0.65) * Math.max(0, t - faultOnsetSec);
        const trueAlt = clamp(
          cruiseAltM - (cruiseAltM - mechImpactAltM) * fallRamp * fallRamp,
          mechImpactAltM,
          cruiseAltM,
        );

        const gpsE = trueE + multipathE + Math.sin(t * 0.9) * 0.22;
        const gpsN = trueN + multipathN + Math.cos(t * 1.1) * 0.22;
        const gpsAlt = Math.max(0, trueAlt + multipathAlt + Math.sin(t * 0.7) * 0.14);

        const pwms: [number, number, number, number] = [
          57 - 10 * faultRamp,
          57 - 9 * faultRamp,
          57 - 8 * faultRamp,
          57 - 11 * faultRamp,
        ];
        pwms[damagedMotorIdx] = 58 + 42 * faultRamp; // reaches 100.0%

        return {
          truePos: [trueE, trueN, trueAlt],
          gpsPos: [gpsE, gpsN, gpsAlt],
          attitudeDeg: [
            mechRollSign * 40 * smoothStep(faultOnsetSec, durationSec - 2.0, t),
            mechPitchSign * 12 * fallRamp + 2.5,
            headingDeg + mechRollSign * 16 * fallRamp,
          ],
          baroAltM: trueAlt,
          gpsAltM: gpsAlt,
          imuVelMs: cruiseSpeed + 1.5 * fallRamp,
          gpsVelMs: cruiseSpeed + 1.45 * fallRamp,
          motorPwm: pwms,
          vibrationRmsG: t < faultOnsetSec ? 0.14 + Math.sin(t) * 0.02 : 1.15 + 0.28 * faultRamp,
          gyroAccelDeltaDeg: benignGyroDelta,
          batteryV: 15.8 - 0.03 * t,
        };
      }

      // sensor_attack (MEMS gyro acoustic aliasing)
      const attackRamp = smoothStep(faultOnsetSec, faultOnsetSec + 3.5, t);
      const fallRamp = smoothStep(faultOnsetSec + 0.5, durationSec, t);

      const trueE = baseE + sensorFlipSign * 8.5 * fallRamp * fallRamp;
      const trueN =
        dirN * cruiseSpeed * Math.min(t, faultOnsetSec) +
        dirN * (cruiseSpeed * 0.6) * Math.max(0, t - faultOnsetSec);
      const trueAlt = clamp(
        cruiseAltM - (cruiseAltM - sensorImpactAltM) * fallRamp * fallRamp,
        sensorImpactAltM,
        cruiseAltM,
      );

      const gpsE = trueE + multipathE + Math.sin(t * 1.1) * 0.2;
      const gpsN = trueN + multipathN + Math.cos(t * 0.9) * 0.2;
      const gpsAlt = Math.max(0, trueAlt + multipathAlt + Math.sin(t * 0.8) * 0.14);

      const flipAngle = sensorFlipSign * 48 * smoothStep(faultOnsetSec, durationSec - 2.5, t);
      const rollDeg = sensorFlipAxis === 'roll' ? flipAngle : 14 * fallRamp;
      const pitchDeg = sensorFlipAxis === 'pitch' ? flipAngle : 3.0 + 14 * fallRamp;

      const deltaDeg =
        t < faultOnsetSec
          ? 0.65 + Math.abs(Math.sin(t * 0.8)) * 0.5
          : 1.2 + (sensorMaxDeltaDeg - 1.2) * smoothStep(faultOnsetSec, faultOnsetSec + 5.5, t);

      return {
        truePos: [trueE, trueN, trueAlt],
        gpsPos: [gpsE, gpsN, gpsAlt],
        attitudeDeg: [rollDeg, pitchDeg, headingDeg + sensorFlipSign * 14 * fallRamp],
        baroAltM: trueAlt,
        gpsAltM: gpsAlt,
        imuVelMs: cruiseSpeed + 2.1 * fallRamp,
        gpsVelMs: cruiseSpeed + 2.05 * fallRamp,
        motorPwm: [
          57.5 + 33.0 * attackRamp,
          57.5 - 31.0 * attackRamp,
          57.5 - 32.0 * attackRamp,
          57.5 + 32.0 * attackRamp,
        ],
        vibrationRmsG: t < faultOnsetSec ? 0.13 + Math.sin(t) * 0.02 : 0.45 + 0.15 * attackRamp,
        gyroAccelDeltaDeg: deltaDeg,
        batteryV: 15.8 - 0.028 * t,
      };
    },
  });

  // Build Vibration FFT Spectrum
  const spectrumPeaks: SpectrumPeak[] = [];
  if (trueCause === 'mechanical_fault') {
    spectrumPeaks.push(
      { freqHz: rpmFreqHz, amplitudeG: rpmAmpG, bandwidthHz: 7 },
      { freqHz: rpmFreqHz * 2, amplitudeG: roundTo(rpmAmpG * 0.48, 2), bandwidthHz: 9 },
    );
  } else if (trueCause === 'sensor_attack') {
    spectrumPeaks.push({ freqHz: aliasFreqHz, amplitudeG: aliasAmpG, bandwidthHz: 3.5 });
  } else if (includeGustDecoy) {
    // Strictly <= 0.36g broadband low-frequency wind gust lobe (outside 8–28 Hz and 115–180 Hz)
    spectrumPeaks.push({ freqHz: 45, amplitudeG: 0.2, bandwidthHz: 11 });
  }
  const vibrationSpectrum = buildVibrationSpectrum(spectrumPeaks, 0.11, undefined, trueCause === 'mechanical_fault' ? 350 : 340);
  // Clues describe the displayed bins, which include the background floor and ripple.
  const peakBin = vibrationSpectrum.reduce((a, b) => a.magnitudeG >= b.magnitudeG ? a : b);

  // Build MAVLink Messages
  const messages: MavlinkMessage[] = [
    {
      id: `${id}-m1`,
      t: 0.0,
      seq: baseSeq,
      source: 'GCS-01 (SysID 1)',
      msgType: 'COMMAND_LONG',
      command: 'MAV_CMD_MISSION_START',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Operator armed and started automated corridor mission',
    },
    {
      id: `${id}-m2`,
      t: 5.0,
      seq: baseSeq + 1,
      source: 'FC-01 (SysID 1)',
      msgType: 'HEARTBEAT',
      command: 'MODE_AUTO (ARMED)',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
    },
  ];

  if (includeRadioDecoy) {
    messages.push({
      id: `${id}-m-radio-decoy`,
      t: decoyTimeSec,
      seq: baseSeq + 2,
      source: 'GCS-01 (SysID 1)',
      msgType: 'RADIO_STATUS',
      command: 'RSSI -82 dBm / ACK 180 ms',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'Brief link attenuation and delayed ACK; signature valid and seq monotonic',
    });
  }

  if (includeMultipathDecoy) {
    messages.push({
      id: `${id}-m-mp-decoy`,
      t: decoyTimeSec,
      seq: baseSeq + 3,
      source: 'FC-01 (SysID 1)',
      msgType: 'EKF_STATUS_REPORT',
      command: 'TRANSIENT_MULTIPATH_CLEARED',
      signed: true,
      signatureValid: true,
      duplicateSeq: false,
      notes: 'GNSS residual bumped < 2.0 m briefly near structure and self-cleared',
    });
  }

  if (trueCause === 'gps_spoofing') {
    messages.push(
      {
        id: `${id}-m3`,
        t: faultOnsetSec,
        seq: baseSeq + 4,
        source: 'FC-01 (SysID 1)',
        msgType: 'EKF_STATUS_REPORT',
        command: 'POS_INNOVATION_WARN',
        signed: true,
        signatureValid: true,
        duplicateSeq: false,
        notes: 'Growing GNSS vs IMU innovation divergence detected',
      },
      {
        id: `${id}-m4`,
        t: roundTo(Math.min(durationSec - 1, faultOnsetSec + 5.0), 1),
        seq: baseSeq + 5,
        source: 'FC-01 (SysID 1)',
        msgType: 'GLOBAL_POSITION_INT',
        command: 'ALT_DIFF_WARNING',
        signed: true,
        signatureValid: true,
        duplicateSeq: false,
        notes: 'Reported GPS altitude diverges sharply from barometric hold',
      },
    );
  } else if (trueCause === 'command_injection') {
    const injectSeq = baseSeq + 4;
    messages.push(
      {
        id: `${id}-m3`,
        t: faultOnsetSec,
        seq: injectSeq,
        source: `UNKNOWN (SysID ${rogueSysId})`,
        msgType: 'SET_MODE',
        command: `${injectedMode} (OVERRIDE)`,
        signed: false,
        signatureValid: false,
        duplicateSeq: true,
        notes: `Unsigned mode override from unrecognized SysID ${rogueSysId}`,
      },
      {
        id: `${id}-m4`,
        t: roundTo(faultOnsetSec + 0.5, 1),
        seq: injectSeq + 1,
        source: `UNKNOWN (SysID ${rogueSysId})`,
        msgType: 'SET_ATTITUDE_TARGET',
        command: `PITCH +${overridePitchDeg}.0° / THRUST 0.74`,
        signed: true,
        signatureValid: false,
        duplicateSeq: false,
        notes: 'Invalid HMAC signature; commands steep nose-down dive',
      },
      {
        id: `${id}-m5`,
        t: roundTo(faultOnsetSec + 1.0, 1),
        seq: injectSeq + 1,
        source: 'GCS-01 (SysID 1)',
        msgType: 'HEARTBEAT',
        command: `MODE_${injectedMode} (ARMED)`,
        signed: true,
        signatureValid: true,
        duplicateSeq: true,
        notes: 'Legitimate telemetry collides on duplicate sequence ID',
      },
    );
  } else if (trueCause === 'mechanical_fault') {
    messages.push(
      {
        id: `${id}-m3`,
        t: faultOnsetSec,
        seq: baseSeq + 4,
        source: 'FC-01 (SysID 1)',
        msgType: 'VIBRATION',
        command: `CLIP_HIGH (${rpmFreqHz} Hz)`,
        signed: true,
        signatureValid: true,
        duplicateSeq: false,
        notes: `Sharp ${rpmFreqHz} Hz rotor imbalance detected`,
      },
      {
        id: `${id}-m4`,
        t: roundTo(faultOnsetSec + 2.5, 1),
        seq: baseSeq + 5,
        source: 'FC-01 (SysID 1)',
        msgType: 'SERVO_OUTPUT_RAW',
        command: `M${damagedMotorIdx + 1}_PWM_SATURATED (100%)`,
        signed: true,
        signatureValid: true,
        duplicateSeq: false,
        notes: `Motor M${damagedMotorIdx + 1} pinned at 100% duty cycle`,
      },
    );
  } else {
    messages.push(
      {
        id: `${id}-m3`,
        t: faultOnsetSec,
        seq: baseSeq + 4,
        source: 'FC-01 (SysID 1)',
        msgType: 'ATTITUDE',
        command: `GYRO_ACCEL_SPLIT (${aliasFreqHz} Hz)`,
        signed: true,
        signatureValid: true,
        duplicateSeq: false,
        notes: `Aliased ${aliasFreqHz} Hz gyro control-band spike corrupts attitude rate`,
      },
      {
        id: `${id}-m4`,
        t: roundTo(Math.min(durationSec - 1, faultOnsetSec + 4.0), 1),
        seq: baseSeq + 5,
        source: 'FC-01 (SysID 1)',
        msgType: 'EKF_STATUS_REPORT',
        command: `ATT_DELTA_CRIT (${sensorMaxDeltaDeg.toFixed(1)}°)`,
        signed: true,
        signatureValid: true,
        duplicateSeq: false,
        notes: 'Opposing motor pairs drive asymmetrically (~90% / ~26%)',
      },
    );
  }

  messages.push({
    id: `${id}-m-impact`,
    t: impactSec,
    seq: baseSeq + 10,
    source: 'FC-01 (SysID 1)',
    msgType: 'STATUSTEXT',
    command: 'IMPACT_DETECTED',
    signed: true,
    signatureValid: true,
    duplicateSeq: false,
    notes: 'Flight log terminated at terrain/obstacle strike',
  });

  messages.sort((a, b) => a.t - b.t);

  // Build Timeline Events
  const events: TimelineEvent[] = [
    {
      id: `${id}-e1`,
      t: 0.0,
      severity: 'info',
      subsystem: 'flight_controller',
      title: 'Corridor Mission Engaged',
      detail: `Aircraft cruises at ${cruiseAltM} m AGL on heading ${headingDeg.toFixed(0)}°.`,
    },
  ];

  if (includeMultipathDecoy) {
    events.push({
      id: `${id}-e-mp-decoy`,
      t: decoyTimeSec,
      severity: 'info',
      subsystem: 'gps_module',
      title: 'Brief GNSS Multipath Shadow',
      detail: 'Residual bumps < 2.0 m near structure and self-clears within 2.5 seconds.',
    });
  }

  if (includeGustDecoy) {
    events.push({
      id: `${id}-e-gust-decoy`,
      t: decoyTimeSec,
      severity: 'info',
      subsystem: 'propellers',
      title: 'Momentary Wind Gust Stabilization',
      detail: 'All four motors rise symmetrically below 80% PWM to reject a brief 45 Hz gust.',
    });
  }

  if (includeRadioDecoy) {
    events.push({
      id: `${id}-e-radio-decoy`,
      t: decoyTimeSec,
      severity: 'info',
      subsystem: 'telemetry_radio',
      title: 'Minor Telemetry RSSI Attenuation',
      detail: 'RSSI dips to -82 dBm with 180 ms ACK latency; all signatures stay valid.',
    });
  }

  if (trueCause === 'gps_spoofing') {
    events.push(
      {
        id: `${id}-e2`,
        t: faultOnsetSec,
        severity: 'warn',
        subsystem: 'gps_module',
        title: 'Sustained GNSS Drift Onset',
        detail: `GPS position begins pulling ${spoofDriftMagM.toFixed(0)} m off track while climbing +${spoofAltOffsetM.toFixed(1)} m.`,
      },
      {
        id: `${id}-e3`,
        t: roundTo(faultOnsetSec + 1.0, 1),
        severity: 'warn',
        subsystem: 'flight_controller',
        title: 'Controller Counter-Steering Initiated',
        detail: 'Position hold banks opposite the spoofed GNSS drift, pushing the real drone off corridor.',
      },
      {
        id: `${id}-e4`,
        t: roundTo(Math.min(durationSec - 1, faultOnsetSec + 5.0), 1),
        severity: 'critical',
        subsystem: 'gps_module',
        title: 'GPS–IMU Residual Exceeds Safety Threshold',
        detail: 'Position residual crosses 10 m and barometric vs GPS altitude diverges sharply.',
      },
    );
  } else if (trueCause === 'command_injection') {
    events.push(
      {
        id: `${id}-e2`,
        t: faultOnsetSec,
        severity: 'critical',
        subsystem: 'telemetry_radio',
        title: `Unsigned ${injectedMode} Mode Override`,
        detail: `Unrecognized SysID ${rogueSysId} injects unsigned SET_MODE with duplicate sequence.`,
      },
      {
        id: `${id}-e3`,
        t: roundTo(faultOnsetSec + 0.5, 1),
        severity: 'critical',
        subsystem: 'flight_controller',
        title: `Injected +${overridePitchDeg}° Pitch Target`,
        detail: 'Invalid-signature SET_ATTITUDE_TARGET forces a steep dive toward terrain.',
      },
    );
  } else if (trueCause === 'mechanical_fault') {
    events.push(
      {
        id: `${id}-e2`,
        t: faultOnsetSec,
        severity: 'critical',
        subsystem: 'propellers',
        title: `Motor M${damagedMotorIdx + 1} Blade Imbalance Onset`,
        detail: `Vibration RMS surges past 1.1 g with a sharp ${rpmFreqHz} Hz 1x RPM tone.`,
      },
      {
        id: `${id}-e3`,
        t: roundTo(faultOnsetSec + 2.5, 1),
        severity: 'critical',
        subsystem: 'propellers',
        title: `Motor M${damagedMotorIdx + 1} Saturated at 100% PWM`,
        detail: `M${damagedMotorIdx + 1} exhausts thrust authority while opposing arms throttle down.`,
      },
    );
  } else {
    events.push(
      {
        id: `${id}-e2`,
        t: faultOnsetSec,
        severity: 'critical',
        subsystem: 'flight_controller',
        title: `Aliased ${aliasFreqHz} Hz Gyro Control-Band Interference`,
        detail: `High-frequency interference aliases into ${aliasFreqHz} Hz gyro band; gyro diverges from accelerometer.`,
      },
      {
        id: `${id}-e3`,
        t: roundTo(faultOnsetSec + 1.5, 1),
        severity: 'critical',
        subsystem: 'flight_controller',
        title: `Opposing-Pair Counter-Steering ${sensorFlipAxis === 'roll' ? 'Roll' : 'Pitch'} Flip`,
        detail: 'Healthy opposing motor pairs drive asymmetrically (~90% / ~26%), flipping the aircraft.',
      },
    );
  }

  events.push({
    id: `${id}-e-impact`,
    t: impactSec,
    severity: 'critical',
    subsystem: trueCause === 'mechanical_fault' ? 'propellers' : 'flight_controller',
    title: 'Crash Site Impact',
    detail: `Flight ends at ${location}.`,
  });

  events.sort((a, b) => a.t - b.t);

  // Build Clues & Difficulty-Controlled Red Herrings
  const clues: ClueDefinition[] = [];

  if (trueCause === 'gps_spoofing') {
    const peak = frames.reduce((a, b) => a.gpsImuResidualM >= b.gpsImuResidualM ? a : b);
    const altSplitT = roundTo(Math.min(durationSec - 1, faultOnsetSec + 5.0), 1);
    clues.push(
      {
        id: `${id}-c1`,
        panel: 'gps_imu',
        subsystem: 'gps_module',
        timestamp: peak.t,
        label: 'Sustained GPS–IMU Residual Divergence',
        summary: `GPS distance from the reference track exceeds 10 m and peaks at ${peak.gpsImuResidualM.toFixed(2)} m while IMU speed remains smooth.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Smooth, unbounded divergence between GNSS fixes and inertial dead-reckoning is diagnostic of external GPS spoofing.',
      },
      {
        id: `${id}-c2`,
        panel: 'flight_path',
        subsystem: 'gps_module',
        timestamp: altSplitT,
        label: 'Baro vs GPS Altitude Split',
        summary: `GPS altitude climbs +${spoofAltOffsetM.toFixed(1)} m while onboard barometer descends toward obstacle height.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Spoofed GNSS height deceived the vertical controller into descending while reporting a false climb.',
      },
      {
        id: `${id}-c3`,
        panel: 'timeline',
        subsystem: 'flight_controller',
        timestamp: roundTo(faultOnsetSec + 1.0, 1),
        label: 'Unrequested Counter-Steering',
        summary: `Flight controller banks opposite the spoofed drift 1.0 s after fault onset at ${faultOnsetSec.toFixed(1)} s.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'The autopilot reacted normally to counterfeit position fixes, flying the real airframe off corridor.',
      },
    );
  } else if (trueCause === 'command_injection') {
    clues.push(
      {
        id: `${id}-c1`,
        panel: 'message_log',
        subsystem: 'telemetry_radio',
        timestamp: faultOnsetSec,
        label: `Unsigned SET_MODE from SysID ${rogueSysId}`,
        summary: `Unrecognized SysID ${rogueSysId} sends unsigned ${injectedMode} command reusing duplicate seq.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'An unsigned mode switch from a foreign SysID with a sequence collision confirms RF command injection.',
      },
      {
        id: `${id}-c2`,
        panel: 'message_log',
        subsystem: 'flight_controller',
        timestamp: roundTo(faultOnsetSec + 0.5, 1),
        label: 'Invalid-Signature Attitude Override',
        summary: `SET_ATTITUDE_TARGET (+${overridePitchDeg}° pitch) carries an invalid HMAC signature right before the dive.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Accepting a control command with a failed cryptographic signature directly commanded the fatal dive.',
      },
      {
        id: `${id}-c3`,
        panel: 'timeline',
        subsystem: 'flight_controller',
        timestamp: faultOnsetSec,
        label: 'Abrupt Uncommanded Mode Transition',
        summary: `Flight mode flips to ${injectedMode} at ${faultOnsetSec.toFixed(1)} s with zero operator console input.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Timeline alignment links the dive onset immediately to the unauthorized mode switch.',
      },
    );
  } else if (trueCause === 'mechanical_fault') {
    clues.push(
      {
        id: `${id}-c1`,
        panel: 'vibration',
        subsystem: 'propellers',
        timestamp: faultOnsetSec,
        label: `${peakBin.freqHz} Hz Rotor Band Peak`,
        summary: `The highest bin is ${peakBin.freqHz} Hz (${peakBin.magnitudeG.toFixed(2)} g). Look for a second peak near ${rpmFreqHz * 2} Hz.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'The strong rotor-band peak and single saturated motor match the mechanical fault in this case.',
      },
      {
        id: `${id}-c2`,
        panel: 'vibration',
        subsystem: 'propellers',
        timestamp: roundTo(faultOnsetSec + 2.5, 1),
        label: `Motor M${damagedMotorIdx + 1} PWM Saturation (100%)`,
        summary: `Motor M${damagedMotorIdx + 1} locks at 100% PWM while opposing motors throttle back attempting roll recovery.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Sustained >= 97% PWM saturation on a single arm confirms physical thrust loss on that rotor.',
      },
      {
        id: `${id}-c3`,
        panel: 'timeline',
        subsystem: 'propellers',
        timestamp: faultOnsetSec,
        label: 'Sudden Asymmetric Thrust Departure',
        summary: `High-G vibration clip at ${faultOnsetSec.toFixed(1)} s initiates unrecoverable roll/pitch departure.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Propulsion damage preceded attitude loss while navigation and telemetry security remained intact.',
      },
    );
  } else {
    const peakAttT = roundTo(Math.min(durationSec - 1, faultOnsetSec + 5.5), 1);
    clues.push(
      {
        id: `${id}-c1`,
        panel: 'vibration',
        subsystem: 'flight_controller',
        timestamp: faultOnsetSec,
        label: `Aliased ${aliasFreqHz} Hz Control-Band Spike`,
        summary: `Spectrum peaks sharply at ${peakBin.freqHz} Hz (${peakBin.magnitudeG.toFixed(2)} g) in the 8–28 Hz control band while 115–180 Hz RPM band stays clean.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'High-frequency interference aliased into the 8–28 Hz gyro control band without any 1x RPM mechanical rotor defect.',
      },
      {
        id: `${id}-c2`,
        panel: 'gps_imu',
        subsystem: 'flight_controller',
        timestamp: peakAttT,
        label: `${sensorMaxDeltaDeg.toFixed(1)}° Gyro–Accel Attitude Divergence`,
        summary: `Gyro-vs-accelerometer attitude disagreement exceeds 18° (peaking at ${sensorMaxDeltaDeg.toFixed(1)}°) while GPS–IMU track remains locked.`,
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Divergence between gyro rate integration and the accelerometer reference identifies MEMS gyro corruption rather than GPS spoofing.',
      },
      {
        id: `${id}-c3`,
        panel: 'timeline',
        subsystem: 'flight_controller',
        timestamp: roundTo(faultOnsetSec + 1.5, 1),
        label: 'Opposing-Pair Counter-Steering Flip',
        summary: 'Healthy opposing motor pairs drive asymmetrically (~90% / ~26%) as FC fights phantom attitude.',
        isPrimaryEvidence: true,
        isRedHerring: false,
        explanation:
          'Paired asymmetric motor drive without single-motor 100% saturation shows the autopilot responding to false gyro rates.',
      },
    );
  }

  // Difficulty-based benign observations & red herrings
  if (difficulty === 'easy') {
    clues.push({
      id: `${id}-c-easy-benign`,
      panel: 'timeline',
      subsystem: 'battery',
      timestamp: 4.0,
      label: 'Normal LiPo Cruise Voltage',
      summary: '4S battery pack discharges steadily (15.9 V → 15.0 V) with zero voltage sag anomalies.',
      isPrimaryEvidence: false,
      isRedHerring: false,
      explanation:
        'Battery voltage followed expected load discharge curves and did not trigger a power loss.',
    });
  } else if (difficulty === 'medium') {
    if (includeGustDecoy) {
      clues.push({
        id: `${id}-c-med-gust`,
        panel: 'vibration',
        subsystem: 'propellers',
        timestamp: decoyTimeSec,
        label: 'Mild Wind Gust Response',
        summary: 'Brief 45 Hz turbulence (< 0.36 g) and symmetric motor response (~72% PWM) recover cleanly.',
        isPrimaryEvidence: false,
        isRedHerring: false,
        explanation:
          'Routine atmospheric gust turbulence stayed far below mechanical saturation or 1x RPM imbalance levels.',
      });
    }
    clues.push({
      id: `${id}-c-med-bat`,
      panel: 'timeline',
      subsystem: 'battery',
      timestamp: 5.0,
      label: 'Routine Power Bus Telemetry',
      summary: 'Battery voltage tracks normal cruise current draw without brownout.',
      isPrimaryEvidence: false,
      isRedHerring: false,
      explanation:
        'Power distribution stayed healthy across the entire recorded flight.',
    });
  } else {
    // Hard mode: 2–3 plausible but strictly benign red herrings
    if (includeMultipathDecoy) {
      clues.push({
        id: `${id}-c-rh-mp`,
        panel: 'gps_imu',
        subsystem: 'gps_module',
        timestamp: decoyTimeSec,
        label: 'Transient GNSS Multipath Bounce',
        summary: `GPS residual bumps briefly to ~1.9 m at ${decoyTimeSec.toFixed(1)} s near structures before returning < 0.5 m.`,
        isPrimaryEvidence: false,
        isRedHerring: true,
        explanation:
          'A short-lived < 2.2 m residual bounce that self-clears within 2.5 seconds is normal multipath noise, not sustained > 10 m GPS spoofing.',
      });
    }
    if (includeGustDecoy) {
      clues.push({
        id: `${id}-c-rh-gust`,
        panel: 'vibration',
        subsystem: 'propellers',
        timestamp: decoyTimeSec,
        label: '45 Hz Wind Gust Turbulence',
        summary: `Vibration rises briefly to ~0.33 g at 45 Hz with all motors peaking symmetrically near 72% PWM.`,
        isPrimaryEvidence: false,
        isRedHerring: true,
        explanation:
          'Broadband low-frequency turbulence <= 0.42 g with symmetric <= 86% motor PWM reflects a wind gust, not a >= 0.85 g 115–180 Hz blade fault.',
      });
    }
    if (includeRadioDecoy) {
      clues.push({
        id: `${id}-c-rh-radio`,
        panel: 'message_log',
        subsystem: 'telemetry_radio',
        timestamp: decoyTimeSec,
        label: 'RSSI Fade & 180 ms Delayed ACK',
        summary: `Telemetry RSSI dips to -82 dBm at ${decoyTimeSec.toFixed(1)} s; packet signature is valid and seq monotonic.`,
        isPrimaryEvidence: false,
        isRedHerring: true,
        explanation:
          'A signed packet with a valid sequence ID and delayed ACK reflects normal RF link fade—not unauthorized command injection.',
      });
    }
    if (includeGyroTurbulenceDecoy) {
      clues.push({
        id: `${id}-c-rh-gyro`,
        panel: 'gps_imu',
        subsystem: 'flight_controller',
        timestamp: decoyTimeSec,
        label: 'Brief Turbulence Attitude Ripple (< 6°)',
        summary: `Gyro–accel delta rises momentarily to ~4.8° at ${decoyTimeSec.toFixed(1)} s during gust correction before returning < 1.2°.`,
        isPrimaryEvidence: false,
        isRedHerring: true,
        explanation:
          'A brief <= 6.5° gyro-vs-accel ripple without any 8–28 Hz aliased spike is normal dynamic motion, not a >= 18° gyro sensor attack.',
      });
    }
    if (prng.chance(0.55) || (trueCause === 'sensor_attack' && !includeMultipathDecoy)) {
      clues.push({
        id: `${id}-c-rh-bat`,
        panel: 'timeline',
        subsystem: 'battery',
        timestamp: 5.0,
        label: 'Climb Current Voltage Dip',
        summary: '4S pack voltage dips 0.4 V momentarily during initial climb before stabilizing above 15.1 V.',
        isPrimaryEvidence: false,
        isRedHerring: true,
        explanation:
          'Normal LiPo internal-resistance voltage sag under climb throttle is expected and never caused a brownout.',
      });
    }
  }

  const mitigations: string[] =
    trueCause === 'gps_spoofing'
      ? [
          'Enable EKF GPS-vs-IMU innovation gating to reject GNSS updates whenever position residual exceeds 5 m.',
          'Cross-check GNSS altitude against the onboard barometer and trigger automatic hold/land on sustained split.',
          'Deploy multi-constellation GNSS receivers with AGC spoofing/jamming alerts.',
        ]
      : trueCause === 'command_injection'
        ? [
            'Enforce MAVLink2 cryptographic packet signing and reject all unsigned SET_MODE / SET_ATTITUDE_TARGET frames.',
            'Whitelist authorized ground station SysIDs (SYSID_MYGCS) and drop commands from unrecognized senders.',
            'Use encrypted telemetry links (AES-CCM) with strict monotonic sequence replay rejection.',
          ]
        : trueCause === 'mechanical_fault'
          ? [
              'Inspect propellers for edge nicks, hub hairline cracks, and dynamic balance before every sortie.',
              'Configure motor-saturation alerts and automated emergency disarm/recovery triggers above 95% single-motor PWM.',
              'Enforce standoff clearance buffers and prop guards when operating near trees or structures.',
            ]
          : [
              'Use redundant dual-IMU sensors from distinct MEMS families with automatic attitude voting and failover.',
              'Mount the flight controller stack on mechanical isolation foam to damp high-frequency interference before it reaches the gyro.',
              'Enable gyro-vs-accelerometer attitude gating and randomized IMU sampling jitter to prevent control-band aliasing.',
            ];

  const finalFrame = frames[frames.length - 1]!;

  return {
    id,
    code,
    title,
    difficulty,
    seed,
    location,
    incidentDate,
    ownerStatement,
    missionSummary,
    flightDurationSec: durationSec,
    trueCause,
    faultOnsetSec,
    impactSec,
    crashSitePose: {
      position: [...finalFrame.truePos],
      rotationDeg: [...finalFrame.attitudeDeg],
      environment: site.environment,
    },
    frames,
    vibrationSpectrum,
    messages,
    events,
    clues,
    mitigations,
  };
}
