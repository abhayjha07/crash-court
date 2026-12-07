import type { CaseData, CauseId } from './types';

// Primary Fault Detection Bands
export const SPOOF_PRIMARY_RESIDUAL_M = 10.0;
export const SPOOF_PRIMARY_ALT_DIV_M = 4.5;

export const INJECT_PRIMARY_ANOMALOUS_MSG_COUNT = 2;

export const MECH_PRIMARY_FFT_PEAK_G = 0.85;
export const MECH_PRIMARY_FREQ_MIN_HZ = 115;
export const MECH_PRIMARY_FREQ_MAX_HZ = 180;
export const MECH_PRIMARY_MOTOR_PWM_PCT = 97;

export const SENSOR_PRIMARY_ALIAS_MIN_HZ = 8;
export const SENSOR_PRIMARY_ALIAS_MAX_HZ = 28;
export const SENSOR_PRIMARY_FFT_PEAK_G = 0.75;
export const SENSOR_PRIMARY_RPM_BAND_MAX_G = 0.4;
export const SENSOR_PRIMARY_GYRO_DELTA_DEG = 18.0;

// Benign / Red-Herring Ceilings (Strict Separation from Primary Bands)
export const SPOOF_BENIGN_MAX_RESIDUAL_M = 2.2;
export const SPOOF_BENIGN_MAX_ALT_DIV_M = 1.8;

export const MECH_BENIGN_MAX_FFT_G = 0.42;
export const MECH_BENIGN_MAX_MOTOR_PWM_PCT = 86;

export const SENSOR_BENIGN_MAX_GYRO_DELTA_DEG = 6.5;
export const SENSOR_BENIGN_MAX_ALIAS_FFT_G = 0.35;

export interface CaseForensicMetrics {
  maxGpsImuResidualM: number;
  maxAltDivergenceM: number;
  anomalousAuthMessageCount: number;
  fftPeakFreqHz: number;
  fftPeakMagnitudeG: number;
  aliasBandPeakG: number;
  rpmBandPeakG: number;
  maxMotorPwmPct: number;
  maxGyroAccelDeltaDeg: number;
}

export function extractCaseForensicMetrics(caseData: CaseData): CaseForensicMetrics {
  let maxGpsImuResidualM = 0;
  let maxAltDivergenceM = 0;
  let maxMotorPwmPct = 0;
  let maxGyroAccelDeltaDeg = 0;

  for (const frame of caseData.frames) {
    if (frame.gpsImuResidualM > maxGpsImuResidualM) {
      maxGpsImuResidualM = frame.gpsImuResidualM;
    }
    const altDiv = Math.abs(frame.gpsAltM - frame.baroAltM);
    if (altDiv > maxAltDivergenceM) {
      maxAltDivergenceM = altDiv;
    }
    if (frame.gyroAccelDeltaDeg > maxGyroAccelDeltaDeg) {
      maxGyroAccelDeltaDeg = frame.gyroAccelDeltaDeg;
    }
    for (const pwm of frame.motorPwm) {
      if (pwm > maxMotorPwmPct) {
        maxMotorPwmPct = pwm;
      }
    }
  }

  let fftPeakFreqHz = 0;
  let fftPeakMagnitudeG = 0;
  let aliasBandPeakG = 0;
  let rpmBandPeakG = 0;

  for (const bin of caseData.vibrationSpectrum) {
    if (bin.magnitudeG > fftPeakMagnitudeG) {
      fftPeakMagnitudeG = bin.magnitudeG;
      fftPeakFreqHz = bin.freqHz;
    }
    if (
      bin.freqHz >= SENSOR_PRIMARY_ALIAS_MIN_HZ &&
      bin.freqHz <= SENSOR_PRIMARY_ALIAS_MAX_HZ &&
      bin.magnitudeG > aliasBandPeakG
    ) {
      aliasBandPeakG = bin.magnitudeG;
    }
    if (
      bin.freqHz >= MECH_PRIMARY_FREQ_MIN_HZ &&
      bin.freqHz <= MECH_PRIMARY_FREQ_MAX_HZ &&
      bin.magnitudeG > rpmBandPeakG
    ) {
      rpmBandPeakG = bin.magnitudeG;
    }
  }

  const anomalousAuthMessageCount = caseData.messages.filter(
    (m) => !m.signed || !m.signatureValid || m.duplicateSeq,
  ).length;

  return {
    maxGpsImuResidualM,
    maxAltDivergenceM,
    anomalousAuthMessageCount,
    fftPeakFreqHz,
    fftPeakMagnitudeG,
    aliasBandPeakG,
    rpmBandPeakG,
    maxMotorPwmPct,
    maxGyroAccelDeltaDeg,
  };
}

export function detectTriggeredFaultSignatures(caseData: CaseData): CauseId[] {
  const m = extractCaseForensicMetrics(caseData);
  const triggered: CauseId[] = [];

  if (
    m.maxGpsImuResidualM >= SPOOF_PRIMARY_RESIDUAL_M &&
    m.maxAltDivergenceM >= SPOOF_PRIMARY_ALT_DIV_M
  ) {
    triggered.push('gps_spoofing');
  }

  if (m.anomalousAuthMessageCount >= INJECT_PRIMARY_ANOMALOUS_MSG_COUNT) {
    triggered.push('command_injection');
  }

  if (
    m.fftPeakFreqHz >= MECH_PRIMARY_FREQ_MIN_HZ &&
    m.fftPeakFreqHz <= MECH_PRIMARY_FREQ_MAX_HZ &&
    m.fftPeakMagnitudeG >= MECH_PRIMARY_FFT_PEAK_G &&
    m.maxMotorPwmPct >= MECH_PRIMARY_MOTOR_PWM_PCT
  ) {
    triggered.push('mechanical_fault');
  }

  if (
    m.aliasBandPeakG >= SENSOR_PRIMARY_FFT_PEAK_G &&
    m.rpmBandPeakG <= SENSOR_PRIMARY_RPM_BAND_MAX_G &&
    m.maxGyroAccelDeltaDeg >= SENSOR_PRIMARY_GYRO_DELTA_DEG &&
    m.maxMotorPwmPct < MECH_PRIMARY_MOTOR_PWM_PCT
  ) {
    triggered.push('sensor_attack');
  }

  return triggered;
}
