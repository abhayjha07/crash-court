import { describe, expect, it } from 'vitest';
import { HANDCRAFTED_CASES } from '../../data/handcraftedCases';
import { ACTIVE_CAUSES, generateCase } from '../caseGenerator';
import {
  MECH_BENIGN_MAX_FFT_G,
  MECH_BENIGN_MAX_MOTOR_PWM_PCT,
  SPOOF_BENIGN_MAX_ALT_DIV_M,
  SPOOF_BENIGN_MAX_RESIDUAL_M,
  detectTriggeredFaultSignatures,
  extractCaseForensicMetrics,
} from '../forensicThresholds';
import { createPrng } from '../prng';
import { buildPostVerdictMarkers, projectTrajectoryToScene } from '../replayMath';
import { evaluateVerdict } from '../scoring';
import { EVIDENCE_PANELS, SUBSYSTEMS } from '../subsystems';
import { TELEMETRY_STEP_SEC } from '../telemetryBuilder';
import type { ComponentId, Difficulty, EvidencePanelId } from '../types';

const VALID_PANELS = new Set<EvidencePanelId>(EVIDENCE_PANELS.map((p) => p.id));
const VALID_SUBSYSTEMS = new Set<ComponentId>(SUBSYSTEMS.map((s) => s.id));
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

describe('createPrng — deterministic seeded randomness', () => {
  it('produces identical sequences for matching seeds and diverges for distinct seeds', () => {
    const a = createPrng(4821);
    const b = createPrng(4821);
    const c = createPrng(4822);

    const seqA = Array.from({ length: 8 }, () => a.next());
    const seqB = Array.from({ length: 8 }, () => b.next());
    const seqC = Array.from({ length: 8 }, () => c.next());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    expect(a.int(10, 20)).toBe(b.int(10, 20));
    expect(a.shuffle([1, 2, 3, 4, 5])).toEqual(b.shuffle([1, 2, 3, 4, 5]));
  });
});

describe('caseGenerator — 60-case stress test & strict non-ambiguity', () => {
  it('verifies handcrafted cases also trigger exact single-cause forensic signatures', () => {
    for (const c of HANDCRAFTED_CASES) {
      expect(detectTriggeredFaultSignatures(c)).toEqual([c.trueCause]);
    }
  });

  it('produces all 3 active causes evenly across 30 consecutive seeds and excludes sensor_attack', () => {
    const counts = new Map<string, number>();
    for (let seed = 1; seed <= 30; seed += 1) {
      const c = generateCase(seed, 'medium');
      expect(ACTIVE_CAUSES).toContain(c.trueCause);
      expect(c.trueCause).not.toBe('sensor_attack');
      counts.set(c.trueCause, (counts.get(c.trueCause) ?? 0) + 1);
    }

    expect(counts.get('gps_spoofing')).toBe(10);
    expect(counts.get('command_injection')).toBe(10);
    expect(counts.get('mechanical_fault')).toBe(10);
  });

  it('passes determinism, structural, non-ambiguity, difficulty, 3D replay, and scoring checks across 60 cases (seeds 101..120 x 3 difficulties)', () => {
    for (let seed = 101; seed <= 120; seed += 1) {
      for (const difficulty of DIFFICULTIES) {
        const c = generateCase(seed, difficulty);
        const clone = generateCase(seed, difficulty);

        // 1. Determinism
        expect(c).toEqual(clone);

        // 2. Structural integrity & 2 Hz monotonic timestamps
        expect(c.frames.length).toBeGreaterThan(20);
        expect(c.vibrationSpectrum.length).toBeGreaterThan(10);
        expect(c.messages.length).toBeGreaterThanOrEqual(4);
        expect(c.events.length).toBeGreaterThanOrEqual(4);
        expect(c.mitigations.length).toBeGreaterThanOrEqual(2);
        expect(c.frames[0]?.t).toBe(0);
        expect(c.frames[c.frames.length - 1]?.t).toBe(c.impactSec);

        for (let i = 1; i < c.frames.length; i += 1) {
          expect(c.frames[i]!.t - c.frames[i - 1]!.t).toBeCloseTo(TELEMETRY_STEP_SEC, 5);
        }
        for (let i = 1; i < c.messages.length; i += 1) {
          expect(c.messages[i]!.t).toBeGreaterThanOrEqual(c.messages[i - 1]!.t);
        }
        for (let i = 1; i < c.events.length; i += 1) {
          expect(c.events[i]!.t).toBeGreaterThanOrEqual(c.events[i - 1]!.t);
        }

        // 3. Clue validity & difficulty rules
        const primaryClues = c.clues.filter((clue) => clue.isPrimaryEvidence);
        const redHerrings = c.clues.filter((clue) => clue.isRedHerring);

        expect(primaryClues.length).toBeGreaterThanOrEqual(2);
        if (difficulty === 'easy') {
          expect(redHerrings.length).toBe(0);
        } else if (difficulty === 'hard') {
          expect(redHerrings.length).toBeGreaterThanOrEqual(2);
        }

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

        // 4. Strict Non-Ambiguity Classifier & Benign Decoy Ceiling Verification
        const triggered = detectTriggeredFaultSignatures(c);
        expect(triggered).toEqual([c.trueCause]);

        const metrics = extractCaseForensicMetrics(c);
        if (c.trueCause !== 'gps_spoofing') {
          expect(metrics.maxGpsImuResidualM).toBeLessThanOrEqual(SPOOF_BENIGN_MAX_RESIDUAL_M);
          expect(metrics.maxAltDivergenceM).toBeLessThan(SPOOF_BENIGN_MAX_ALT_DIV_M);
        }
        if (c.trueCause !== 'command_injection') {
          expect(metrics.anomalousAuthMessageCount).toBe(0);
        }
        if (c.trueCause !== 'mechanical_fault') {
          expect(metrics.fftPeakMagnitudeG).toBeLessThanOrEqual(MECH_BENIGN_MAX_FFT_G);
          expect(metrics.maxMotorPwmPct).toBeLessThanOrEqual(MECH_BENIGN_MAX_MOTOR_PWM_PCT);
        }

        // 5. Cross-module 3D replay & marker pipeline compatibility
        const proj = projectTrajectoryToScene(c.frames);
        expect(proj.truePoints).toHaveLength(c.frames.length);
        for (let i = 0; i < c.frames.length; i += 1) {
          const tp = proj.truePoints[i]!;
          expect(Number.isFinite(tp[0]) && Number.isFinite(tp[1]) && Number.isFinite(tp[2])).toBe(
            true,
          );
          expect(tp[1]).toBeGreaterThanOrEqual(0);
          if (c.frames[i]!.truePos[2] > 0.05) {
            expect(tp[1]).toBeGreaterThanOrEqual(0.08);
          }
        }

        const markers = buildPostVerdictMarkers(c, proj);
        expect(markers).toHaveLength(3);
        expect(markers[0]!.kind).toBe('onset');
        expect(markers[1]!.kind).toBe('peak');
        expect(markers[2]!.kind).toBe('impact');
        expect(markers[0]!.t).toBeLessThanOrEqual(markers[1]!.t);
        expect(markers[1]!.t).toBeLessThanOrEqual(markers[2]!.t);

        // 6. Scoring pipeline: exact primary clues + trueCause = 100 / Rank S
        const verdict = evaluateVerdict(c, {
          selectedCause: c.trueCause,
          pinnedClueIds: primaryClues.map((clue) => clue.id),
        });
        expect(verdict.points.total).toBe(100);
        expect(verdict.rank).toBe('S');
      }
    }
  });
});
