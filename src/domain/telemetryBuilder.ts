import type { CaseData, TelemetryFrame, VibrationBin } from './types';

export const TELEMETRY_STEP_SEC = 0.5;
export const NOMINAL_RESIDUAL_LIMIT_M = 2.5;
export const MOTOR_SATURATION_THRESHOLD_PCT = 95;

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function smoothStep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) {
    return x >= edge1 ? 1 : 0;
  }
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function euclideanDistance3D(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

export interface SpectrumPeak {
  freqHz: number;
  amplitudeG: number;
  bandwidthHz: number;
}

export function buildVibrationSpectrum(
  peaks: readonly SpectrumPeak[],
  baselineFloorG = 0.11,
  minFreqHz?: number,
  maxFreqHz = 340,
  stepHz = 5,
): VibrationBin[] {
  const start = minFreqHz ?? 8;
  if (![start, maxFreqHz, stepHz, baselineFloorG].every(Number.isFinite) ||
      start < 0 || maxFreqHz < start || stepHz <= 0 || maxFreqHz + stepHz === maxFreqHz ||
      peaks.some(p => ![p.freqHz, p.amplitudeG, p.bandwidthHz].every(Number.isFinite) || p.bandwidthHz <= 0)) {
    throw new RangeError('Invalid spectrum bounds, step or peak bandwidth.');
  }
  const frequencies: number[] = [];

  if (minFreqHz === undefined) {
    // High-resolution low band (8–36 Hz, step 2 Hz) captures aliased control-band tones
    for (let f = 8; f <= Math.min(36, maxFreqHz); f += 2) {
      frequencies.push(f);
    }
    for (let f = 40; f <= maxFreqHz; f += stepHz) {
      frequencies.push(f);
    }
  } else {
    for (let f = minFreqHz; f <= maxFreqHz; f += stepHz) {
      frequencies.push(f);
    }
  }

  const bins: VibrationBin[] = [];
  for (const freq of frequencies) {
    const ripple =
      Math.sin(freq * 0.17) * 0.025 +
      Math.cos(freq * 0.09) * 0.018 +
      (freq < 80 ? 0.025 : 0);
    let mag = Math.max(0.03, baselineFloorG + ripple);

    for (const peak of peaks) {
      const dist = (freq - peak.freqHz) / peak.bandwidthHz;
      mag += peak.amplitudeG * Math.exp(-0.5 * dist * dist);
    }

    bins.push({
      freqHz: freq,
      magnitudeG: roundTo(mag, 3),
    });
  }
  return bins;
}

export interface TrajectoryInput {
  durationSec: number;
  stepSec?: number;
  sampleAt: (
    t: number,
  ) => Omit<TelemetryFrame, 't' | 'gpsImuResidualM' | 'gyroAccelDeltaDeg'> & {
    gyroAccelDeltaDeg?: number;
  };
}

export function buildTelemetryFrames(input: TrajectoryInput): TelemetryFrame[] {
  const step = input.stepSec ?? TELEMETRY_STEP_SEC;
  // Frame timestamps have centisecond precision. Always include the actual endpoint.
  const duration = input.durationSec;
  const ticks = Math.round(duration * 100);
  const stride = Math.round(step * 100);
  if (!Number.isSafeInteger(ticks) || ticks < 0 || ticks / 100 !== duration ||
      !Number.isSafeInteger(stride) || stride < 1 || stride / 100 !== step) {
    throw new RangeError('Expected nonnegative duration and positive step in whole centiseconds.');
  }
  const count = Math.ceil(ticks / stride);
  const frames: TelemetryFrame[] = [];

  for (let i = 0; i <= count; i += 1) {
    const t = Math.min(i * stride, ticks) / 100;
    const raw = input.sampleAt(t);
    const residual = euclideanDistance3D(raw.truePos, raw.gpsPos);

    frames.push({
      t,
      truePos: [
        roundTo(raw.truePos[0], 2),
        roundTo(raw.truePos[1], 2),
        roundTo(raw.truePos[2], 2),
      ],
      gpsPos: [
        roundTo(raw.gpsPos[0], 2),
        roundTo(raw.gpsPos[1], 2),
        roundTo(raw.gpsPos[2], 2),
      ],
      attitudeDeg: [
        roundTo(raw.attitudeDeg[0], 1),
        roundTo(raw.attitudeDeg[1], 1),
        roundTo(raw.attitudeDeg[2], 1),
      ],
      baroAltM: roundTo(raw.baroAltM, 2),
      gpsAltM: roundTo(raw.gpsAltM, 2),
      gpsImuResidualM: roundTo(residual, 2),
      imuVelMs: roundTo(raw.imuVelMs, 2),
      gpsVelMs: roundTo(raw.gpsVelMs, 2),
      motorPwm: [
        roundTo(raw.motorPwm[0], 1),
        roundTo(raw.motorPwm[1], 1),
        roundTo(raw.motorPwm[2], 1),
        roundTo(raw.motorPwm[3], 1),
      ],
      vibrationRmsG: roundTo(raw.vibrationRmsG, 3),
      gyroAccelDeltaDeg: roundTo(
        raw.gyroAccelDeltaDeg ?? 0.65 + Math.abs(Math.sin(t * 0.8)) * 0.45,
        2,
      ),
      batteryV: roundTo(raw.batteryV, 2),
    });
  }

  return frames;
}

export function getFrameAtTime(frames: readonly TelemetryFrame[], t: number): TelemetryFrame {
  const first = frames[0];
  if (!first) {
    throw new Error('Cannot resolve frame from empty telemetry array.');
  }

  let best = first;
  let bestDiff = Math.abs(first.t - t);

  for (let i = 1; i < frames.length; i += 1) {
    const frame = frames[i];
    if (!frame) {
      continue;
    }
    const diff = Math.abs(frame.t - t);
    if (diff < bestDiff) {
      best = frame;
      bestDiff = diff;
    }
  }

  return best;
}

export interface CaseSignalSummary {
  peakResidualM: number;
  peakVibrationRmsG: number;
  dominantFreqHz: number;
  dominantFreqMagnitudeG: number;
  maxMotorPwm: [number, number, number, number];
  anomalousMessageCount: number;
}

export function summarizeCaseSignals(caseData: CaseData): CaseSignalSummary {
  let peakResidualM = 0;
  let peakVibrationRmsG = 0;
  const maxMotorPwm: [number, number, number, number] = [0, 0, 0, 0];

  for (const frame of caseData.frames) {
    if (frame.gpsImuResidualM > peakResidualM) {
      peakResidualM = frame.gpsImuResidualM;
    }
    if (frame.vibrationRmsG > peakVibrationRmsG) {
      peakVibrationRmsG = frame.vibrationRmsG;
    }
    for (let idx = 0; idx < 4; idx += 1) {
      const pwm = frame.motorPwm[idx] ?? 0;
      if (pwm > (maxMotorPwm[idx] ?? 0)) {
        maxMotorPwm[idx] = pwm;
      }
    }
  }

  let dominantFreqHz = 0;
  let dominantFreqMagnitudeG = 0;
  for (const bin of caseData.vibrationSpectrum) {
    if (bin.magnitudeG > dominantFreqMagnitudeG) {
      dominantFreqMagnitudeG = bin.magnitudeG;
      dominantFreqHz = bin.freqHz;
    }
  }

  const anomalousMessageCount = caseData.messages.filter(
    (msg) => !msg.signed || !msg.signatureValid || msg.duplicateSeq,
  ).length;

  return {
    peakResidualM: roundTo(peakResidualM, 2),
    peakVibrationRmsG: roundTo(peakVibrationRmsG, 3),
    dominantFreqHz,
    dominantFreqMagnitudeG: roundTo(dominantFreqMagnitudeG, 3),
    maxMotorPwm,
    anomalousMessageCount,
  };
}
