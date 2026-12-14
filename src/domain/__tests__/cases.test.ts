import { describe, expect, it } from 'vitest';
import { HANDCRAFTED_CASES } from '../../data/handcraftedCases';
import { CAUSES, EVIDENCE_PANELS, SUBSYSTEMS } from '../subsystems';
import { TELEMETRY_STEP_SEC, summarizeCaseSignals } from '../telemetryBuilder';
import type { CauseId, ComponentId, EvidencePanelId } from '../types';

const VALID_CAUSES = new Set<CauseId>(CAUSES.map((c) => c.id));
const VALID_PANELS = new Set<EvidencePanelId>(EVIDENCE_PANELS.map((p) => p.id));
const VALID_SUBSYSTEMS = new Set<ComponentId>(SUBSYSTEMS.map((s) => s.id));

describe('Handcrafted Cases — Structural & Forensic Invariants', () => {
  it('provides 4 distinct handcrafted cases covering all 4 v1.0 causes', () => {
    expect(HANDCRAFTED_CASES).toHaveLength(4);
    const ids = new Set(HANDCRAFTED_CASES.map((c) => c.id));
    const codes = new Set(HANDCRAFTED_CASES.map((c) => c.code));
    const causes = new Set(HANDCRAFTED_CASES.map((c) => c.trueCause));

    expect(ids.size).toBe(4);
    expect(codes.size).toBe(4);
    expect(causes).toEqual(
      new Set(['gps_spoofing', 'command_injection', 'mechanical_fault', 'sensor_attack']),
    );
  });

  for (const c of HANDCRAFTED_CASES) {
    describe(`${c.code}: ${c.title}`, () => {
      it('has valid metadata, non-empty telemetry arrays, and monotonic 2 Hz timestamps', () => {
        expect(VALID_CAUSES.has(c.trueCause)).toBe(true);
        expect(c.faultOnsetSec).toBeGreaterThan(0);
        expect(c.impactSec).toBeGreaterThan(c.faultOnsetSec);
        expect(c.frames.length).toBeGreaterThan(20);
        expect(c.vibrationSpectrum.length).toBeGreaterThan(10);
        expect(c.messages.length).toBeGreaterThan(3);
        expect(c.events.length).toBeGreaterThan(3);
        expect(c.mitigations.length).toBeGreaterThanOrEqual(2);

        const firstFrame = c.frames[0];
        const lastFrame = c.frames[c.frames.length - 1];
        expect(firstFrame?.t).toBe(0);
        expect(lastFrame?.t).toBe(c.impactSec);

        for (let i = 1; i < c.frames.length; i += 1) {
          const prev = c.frames[i - 1];
          const curr = c.frames[i];
          expect(prev).toBeDefined();
          expect(curr).toBeDefined();
          if (prev && curr) {
            expect(curr.t - prev.t).toBeCloseTo(TELEMETRY_STEP_SEC, 5);
          }
        }

        for (let i = 1; i < c.messages.length; i += 1) {
          const prev = c.messages[i - 1];
          const curr = c.messages[i];
          if (prev && curr) {
            expect(curr.t).toBeGreaterThanOrEqual(prev.t);
          }
        }

        for (let i = 1; i < c.events.length; i += 1) {
          const prev = c.events[i - 1];
          const curr = c.events[i];
          if (prev && curr) {
            expect(curr.t).toBeGreaterThanOrEqual(prev.t);
          }
        }
      });

      it('has >= 2 primary evidence clues, >= 1 benign observation, and valid references', () => {
        const primaryClues = c.clues.filter((clue) => clue.isPrimaryEvidence);
        const benignClues = c.clues.filter((clue) => clue.isRedHerring);

        expect(primaryClues.length).toBeGreaterThanOrEqual(2);
        expect(benignClues.length).toBeGreaterThanOrEqual(1);

        const clueIds = new Set(c.clues.map((clue) => clue.id));
        expect(clueIds.size).toBe(c.clues.length);

        for (const clue of c.clues) {
          expect(VALID_PANELS.has(clue.panel)).toBe(true);
          expect(VALID_SUBSYSTEMS.has(clue.subsystem)).toBe(true);
          expect(clue.isPrimaryEvidence && clue.isRedHerring).toBe(false);
          if (clue.timestamp !== undefined) {
            expect(clue.timestamp).toBeGreaterThanOrEqual(0);
            expect(clue.timestamp).toBeLessThanOrEqual(c.impactSec);
          }
        }
      });
    });
  }

  it('enforces signal-to-cause physics invariants for CC-01 (gps_spoofing)', () => {
    const c = HANDCRAFTED_CASES.find((item) => item.trueCause === 'gps_spoofing');
    expect(c).toBeDefined();
    if (!c) return;

    const summary = summarizeCaseSignals(c);
    expect(summary.peakResidualM).toBeGreaterThan(12);
    expect(summary.dominantFreqMagnitudeG).toBeLessThan(0.25);
    expect(summary.anomalousMessageCount).toBe(0);

    for (const frame of c.frames) {
      for (const pwm of frame.motorPwm) {
        expect(pwm).toBeGreaterThanOrEqual(52);
        expect(pwm).toBeLessThanOrEqual(66);
      }
    }

    const maxGpsAlt = Math.max(...c.frames.map((f) => f.gpsAltM));
    expect(maxGpsAlt).toBeCloseTo(27.0, 1);
  });

  it('enforces signal-to-cause invariants for CC-02 (command_injection)', () => {
    const c = HANDCRAFTED_CASES.find((item) => item.trueCause === 'command_injection');
    expect(c).toBeDefined();
    if (!c) return;

    const summary = summarizeCaseSignals(c);
    expect(summary.anomalousMessageCount).toBeGreaterThanOrEqual(2);
    expect(summary.peakResidualM).toBeLessThan(0.8);
    expect(summary.dominantFreqMagnitudeG).toBeLessThan(0.25);

    const preImpactFrames = c.frames.filter((f) => f.t < c.impactSec);
    for (const frame of preImpactFrames) {
      expect(frame.vibrationRmsG).toBeLessThan(0.25);
    }

    const maxPitch = Math.max(...c.frames.map((f) => f.attitudeDeg[1]));
    expect(maxPitch).toBeCloseTo(38, 0);
  });

  it('enforces signal-to-cause physics invariants for CC-03 (mechanical_fault)', () => {
    const c = HANDCRAFTED_CASES.find((item) => item.trueCause === 'mechanical_fault');
    expect(c).toBeDefined();
    if (!c) return;

    const summary = summarizeCaseSignals(c);
    expect(summary.peakResidualM).toBeLessThan(2.0);
    expect(summary.anomalousMessageCount).toBe(0);
    expect(summary.maxMotorPwm[2]).toBeGreaterThanOrEqual(98);
    expect(summary.maxMotorPwm[0]).toBeLessThan(70);
    expect(summary.dominantFreqHz).toBe(145);
    expect(summary.dominantFreqMagnitudeG).toBeGreaterThan(1.0);

    const bin290 = c.vibrationSpectrum.find((b) => b.freqHz === 290);
    expect(bin290?.magnitudeG).toBeGreaterThan(0.5);
  });

  it('enforces signal-to-cause physics invariants for CC-04 (sensor_attack)', () => {
    const c = HANDCRAFTED_CASES.find((item) => item.trueCause === 'sensor_attack');
    expect(c).toBeDefined();
    if (!c) return;

    const summary = summarizeCaseSignals(c);
    expect(summary.peakResidualM).toBeLessThanOrEqual(2.2);
    expect(summary.anomalousMessageCount).toBe(0);
    expect(summary.dominantFreqHz).toBe(16);
    expect(summary.dominantFreqMagnitudeG).toBeGreaterThanOrEqual(0.75);

    const rpmBins = c.vibrationSpectrum.filter((b) => b.freqHz >= 115 && b.freqHz <= 180);
    for (const bin of rpmBins) {
      expect(bin.magnitudeG).toBeLessThanOrEqual(0.4);
    }

    const maxGyroDelta = Math.max(...c.frames.map((f) => f.gyroAccelDeltaDeg));
    expect(maxGyroDelta).toBeGreaterThanOrEqual(22);

    const maxPwm = Math.max(...summary.maxMotorPwm);
    expect(maxPwm).toBeLessThan(97);
    expect(maxPwm).toBeGreaterThanOrEqual(88);
  });
});

describe('Recorded evidence matches the time investigators jump to', () => {
  it('reports the first 10 m crossing and the actual peak in Ghost Drift', () => {
    const { clues, frames } = HANDCRAFTED_CASES[0]!;
    const clue = clues.find(c => c.panel === 'gps_imu' && c.isPrimaryEvidence)!;
    const crossing = frames.find(f => f.gpsImuResidualM > 10)!;
    expect(crossing.t).toBe(clue.timestamp);
    expect(clue.summary).toContain(`${crossing.gpsImuResidualM} m`);
    expect(clue.summary).toContain(`${Math.max(...frames.map(f => f.gpsImuResidualM))} m`);
  });

  it('reports the sampled wall ripple and spectrum peak in Phantom Roll', () => {
    const { clues, frames, vibrationSpectrum } = HANDCRAFTED_CASES[3]!;
    const ripple = clues.find(c => c.id === 'cc04-c4')!;
    const sample = frames.find(f => f.t === ripple.timestamp)!;
    expect(ripple.summary).toContain(`${sample.gpsImuResidualM} m`);
    const peak = vibrationSpectrum.reduce((a,b) => a.magnitudeG > b.magnitudeG ? a : b);
    expect(clues.find(c => c.id === 'cc04-c1')?.summary)
      .toContain(`${peak.freqHz} Hz (${peak.magnitudeG.toFixed(2)} g)`);
  });
});
