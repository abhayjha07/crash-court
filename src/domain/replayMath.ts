import type { CameraFocusPreset } from './scenePresets';
import { clamp, getFrameAtTime } from './telemetryBuilder';
import type { CaseData, TelemetryFrame } from './types';

export interface TrajectoryProjection {
  scale: number;
  anchorEastM: number;
  anchorNorthM: number;
  truePoints: [number, number, number][];
  gpsPoints: [number, number, number][];
  projectPoint: (enuPos: readonly [number, number, number]) => [number, number, number];
}

export type ReplayMarkerKind = 'onset' | 'peak' | 'impact';

export interface ReplayMarker {
  id: string;
  kind: ReplayMarkerKind;
  t: number;
  label: string;
  tone: 'amber' | 'red';
  scenePos: [number, number, number];
}

export function lerp(a: number, b: number, alpha: number): number {
  return a + (b - a) * alpha;
}

export function lerpAngleDeg(a: number, b: number, alpha: number): number {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  const raw = a + diff * alpha;
  return ((((raw + 180) % 360) + 360) % 360) - 180;
}

export function interpolateTelemetryFrame(
  frames: readonly TelemetryFrame[],
  t: number,
): TelemetryFrame {
  const first = frames[0];
  const last = frames[frames.length - 1];
  if (!first || !last) {
    throw new Error('Cannot interpolate an empty telemetry frame list.');
  }

  if (!Number.isFinite(t)) throw new RangeError('Replay time must be finite.');
  const clampedT = clamp(t, first.t, last.t);

  if (clampedT <= first.t || frames.length === 1) {
    return {
      ...first,
      truePos: [...first.truePos],
      gpsPos: [...first.gpsPos],
      attitudeDeg: [...first.attitudeDeg],
      motorPwm: [...first.motorPwm],
    };
  }
  if (clampedT >= last.t) {
    return {
      ...last,
      truePos: [...last.truePos],
      gpsPos: [...last.gpsPos],
      attitudeDeg: [...last.attitudeDeg],
      motorPwm: [...last.motorPwm],
    };
  }

  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    const midFrame = frames[mid];
    if (midFrame && midFrame.t <= clampedT) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const f0 = frames[lo]!;
  const f1 = frames[hi]!;
  const dt = f1.t - f0.t;
  const alpha = dt > 0 ? clamp((clampedT - f0.t) / dt, 0, 1) : 0;

  return {
    t: clampedT,
    truePos: [
      lerp(f0.truePos[0], f1.truePos[0], alpha),
      lerp(f0.truePos[1], f1.truePos[1], alpha),
      lerp(f0.truePos[2], f1.truePos[2], alpha),
    ],
    gpsPos: [
      lerp(f0.gpsPos[0], f1.gpsPos[0], alpha),
      lerp(f0.gpsPos[1], f1.gpsPos[1], alpha),
      lerp(f0.gpsPos[2], f1.gpsPos[2], alpha),
    ],
    attitudeDeg: [
      lerpAngleDeg(f0.attitudeDeg[0], f1.attitudeDeg[0], alpha),
      lerpAngleDeg(f0.attitudeDeg[1], f1.attitudeDeg[1], alpha),
      lerpAngleDeg(f0.attitudeDeg[2], f1.attitudeDeg[2], alpha),
    ],
    baroAltM: lerp(f0.baroAltM, f1.baroAltM, alpha),
    gpsAltM: lerp(f0.gpsAltM, f1.gpsAltM, alpha),
    gpsImuResidualM: lerp(f0.gpsImuResidualM, f1.gpsImuResidualM, alpha),
    imuVelMs: lerp(f0.imuVelMs, f1.imuVelMs, alpha),
    gpsVelMs: lerp(f0.gpsVelMs, f1.gpsVelMs, alpha),
    motorPwm: [
      lerp(f0.motorPwm[0], f1.motorPwm[0], alpha),
      lerp(f0.motorPwm[1], f1.motorPwm[1], alpha),
      lerp(f0.motorPwm[2], f1.motorPwm[2], alpha),
      lerp(f0.motorPwm[3], f1.motorPwm[3], alpha),
    ],
    vibrationRmsG: lerp(f0.vibrationRmsG, f1.vibrationRmsG, alpha),
    gyroAccelDeltaDeg: lerp(f0.gyroAccelDeltaDeg, f1.gyroAccelDeltaDeg, alpha),
    batteryV: lerp(f0.batteryV, f1.batteryV, alpha),
  };
}

export function projectTrajectoryToScene(
  frames: readonly TelemetryFrame[],
  targetSpanUnits = 15,
): TrajectoryProjection {
  const first = frames[0];
  const last = frames[frames.length - 1];
  if (!first || !last) {
    throw new Error('Cannot project an empty telemetry frame list.');
  }

  let minE = Number.POSITIVE_INFINITY;
  let maxE = Number.NEGATIVE_INFINITY;
  let minN = Number.POSITIVE_INFINITY;
  let maxN = Number.NEGATIVE_INFINITY;
  let maxUp = 0;

  for (const frame of frames) {
    for (const pt of [frame.truePos, frame.gpsPos]) {
      minE = Math.min(minE, pt[0]);
      maxE = Math.max(maxE, pt[0]);
      minN = Math.min(minN, pt[1]);
      maxN = Math.max(maxN, pt[1]);
      maxUp = Math.max(maxUp, pt[2]);
    }
  }

  const horizontalSpan = Math.max(maxE - minE, maxN - minN, 1);
  const scale = targetSpanUnits / Math.max(horizontalSpan, maxUp);
  const anchorEastM = last.truePos[0];
  const anchorNorthM = last.truePos[1];

  const projectPoint = (enuPos: readonly [number, number, number]): [number, number, number] => {
    const x = (enuPos[0] - anchorEastM) * scale;
    const z = -(enuPos[1] - anchorNorthM) * scale;
    const rawY = enuPos[2] * scale;
    const y = enuPos[2] > 0.05 ? Math.max(0.08, rawY) : Math.max(0, rawY);
    return [x, y, z];
  };

  return {
    scale,
    anchorEastM,
    anchorNorthM,
    truePoints: frames.map((f) => projectPoint(f.truePos)),
    gpsPoints: frames.map((f) => projectPoint(f.gpsPos)),
    projectPoint,
  };
}

function getOnsetLabel(cause: CaseData['trueCause']): string {
  switch (cause) {
    case 'gps_spoofing':
      return 'GPS Spoof Onset';
    case 'command_injection':
      return 'Injected Override';
    case 'mechanical_fault':
      return 'Blade Fault Onset';
    case 'sensor_attack':
      return 'Acoustic Attack Onset';
  }
}

function resolvePeakAnomaly(caseData: CaseData): { t: number; label: string } {
  const onset = caseData.faultOnsetSec;
  const impact = caseData.impactSec;

  if (caseData.trueCause === 'gps_spoofing') {
    let bestFrame = getFrameAtTime(caseData.frames, onset);
    for (const f of caseData.frames) {
      if (f.t >= onset && f.t <= impact && f.gpsImuResidualM > bestFrame.gpsImuResidualM) {
        bestFrame = f;
      }
    }
    return { t: bestFrame.t, label: 'Peak Drift Residual' };
  }

  if (caseData.trueCause === 'command_injection') {
    const attitudeInjectMsg = caseData.messages.find(
      (m) =>
        m.t >= onset &&
        m.t <= impact &&
        (!m.signed || !m.signatureValid) &&
        m.msgType === 'SET_ATTITUDE_TARGET',
    );
    if (attitudeInjectMsg) {
      return { t: attitudeInjectMsg.t, label: 'Injected Pitch Command' };
    }
    let peakPitchFrame = getFrameAtTime(caseData.frames, onset);
    for (const f of caseData.frames) {
      if (f.t >= onset && f.t <= impact && Math.abs(f.attitudeDeg[1]) > Math.abs(peakPitchFrame.attitudeDeg[1])) {
        peakPitchFrame = f;
      }
    }
    return { t: peakPitchFrame.t, label: 'Peak Injected Pitch' };
  }

  if (caseData.trueCause === 'mechanical_fault') {
    const satFrame = caseData.frames.find(
      (f) => f.t >= onset && f.t <= impact && f.motorPwm.some((pwm) => pwm >= 98),
    );
    if (satFrame) {
      return { t: satFrame.t, label: 'Motor Saturation' };
    }
    let peakVibFrame = getFrameAtTime(caseData.frames, onset);
    for (const f of caseData.frames) {
      if (f.t >= onset && f.t <= impact && f.vibrationRmsG > peakVibFrame.vibrationRmsG) {
        peakVibFrame = f;
      }
    }
    return { t: peakVibFrame.t, label: 'Peak Rotor Imbalance' };
  }

  let peakDeltaFrame = getFrameAtTime(caseData.frames, onset);
  for (const f of caseData.frames) {
    if (f.t >= onset && f.t <= impact && f.gyroAccelDeltaDeg > peakDeltaFrame.gyroAccelDeltaDeg) {
      peakDeltaFrame = f;
    }
  }
  return { t: peakDeltaFrame.t, label: 'Peak Gyro–Accel Split' };
}

export function buildPostVerdictMarkers(
  caseData: CaseData,
  projection: TrajectoryProjection,
): ReplayMarker[] {
  const onsetFrame = interpolateTelemetryFrame(caseData.frames, caseData.faultOnsetSec);
  const peakInfo = resolvePeakAnomaly(caseData);
  const peakFrame = interpolateTelemetryFrame(caseData.frames, peakInfo.t);
  const impactFrame = interpolateTelemetryFrame(caseData.frames, caseData.impactSec);

  return [
    {
      id: `${caseData.id}-marker-onset`,
      kind: 'onset',
      t: caseData.faultOnsetSec,
      label: getOnsetLabel(caseData.trueCause),
      tone: 'amber',
      scenePos: projection.projectPoint(onsetFrame.truePos),
    },
    {
      id: `${caseData.id}-marker-peak`,
      kind: 'peak',
      t: peakInfo.t,
      label: peakInfo.label,
      tone: 'amber',
      scenePos: projection.projectPoint(peakFrame.truePos),
    },
    {
      id: `${caseData.id}-marker-impact`,
      kind: 'impact',
      t: caseData.impactSec,
      label: 'Impact Site',
      tone: 'red',
      scenePos: projection.projectPoint(impactFrame.truePos),
    },
  ];
}

export function computeReplayOverviewPreset(
  projection: TrajectoryProjection,
): CameraFocusPreset {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (const pt of [...projection.truePoints, ...projection.gpsPoints]) {
    minX = Math.min(minX, pt[0]);
    maxX = Math.max(maxX, pt[0]);
    minY = Math.min(minY, pt[1]);
    maxY = Math.max(maxY, pt[1]);
    minZ = Math.min(minZ, pt[2]);
    maxZ = Math.max(maxZ, pt[2]);
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const cz = (minZ + maxZ) / 2;
  const span = Math.max(maxX - minX, maxZ - minZ, 6);

  return {
    position: [
      cx + span * 0.68,
      Math.max(4.6, maxY + span * 0.42),
      cz + span * 0.68,
    ],
    target: [cx, Math.max(0.4, cy * 0.45), cz],
  };
}
