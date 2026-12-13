import { describe, expect, it } from 'vitest';
import { HANDCRAFTED_CASES } from '../../data/handcraftedCases';
import {
  buildPostVerdictMarkers,
  computeReplayOverviewPreset,
  interpolateTelemetryFrame,
  lerpAngleDeg,
  projectTrajectoryToScene,
} from '../replayMath';

describe('replayMath — Interpolation, Projection, and Post-Verdict Markers', () => {
  it('interpolates exact endpoints, midpoints, clamps out-of-range times, and wraps angles via shortest arc', () => {
    const frames = HANDCRAFTED_CASES[0]!.frames;
    const first = frames[0]!;
    const last = frames[frames.length - 1]!;

    expect(interpolateTelemetryFrame(frames, -5).t).toBe(first.t);
    expect(interpolateTelemetryFrame(frames, last.t + 10).t).toBe(last.t);

    const exact = interpolateTelemetryFrame(frames, frames[4]!.t);
    expect(exact.truePos).toEqual(frames[4]!.truePos);
    expect(exact.motorPwm).toEqual(frames[4]!.motorPwm);

    // Midpoint at t = 0.25s between f0 (t=0.0) and f1 (t=0.5)
    const f0 = frames[0]!;
    const f1 = frames[1]!;
    const mid = interpolateTelemetryFrame(frames, 0.25);
    expect(mid.t).toBeCloseTo(0.25, 5);
    expect(mid.truePos[1]).toBeCloseTo((f0.truePos[1] + f1.truePos[1]) / 2, 5);
    expect(mid.baroAltM).toBeCloseTo((f0.baroAltM + f1.baroAltM) / 2, 5);

    // Shortest-arc heading wraparound: -170 -> +170 passes through +/-180, never 0
    const wrappedMid = lerpAngleDeg(-170, 170, 0.5);
    expect(Math.abs(wrappedMid)).toBeCloseTo(180, 5);

    const wrappedQuarter = lerpAngleDeg(-170, 170, 0.25);
    expect(wrappedQuarter).toBeCloseTo(-175, 5);

    const wrappedReverse = lerpAngleDeg(170, -170, 0.25);
    expect(wrappedReverse).toBeCloseTo(175, 5);
  });

  it('projects trajectories cleanly into Y-up scene coordinates with zero underground points', () => {
    for (const c of HANDCRAFTED_CASES) {
      const proj = projectTrajectoryToScene(c.frames);
      expect(proj.scale).toBeGreaterThan(0);
      expect(proj.truePoints).toHaveLength(c.frames.length);
      expect(proj.gpsPoints).toHaveLength(c.frames.length);

      for (let i = 0; i < c.frames.length; i += 1) {
        const tp = proj.truePoints[i]!;
        const gp = proj.gpsPoints[i]!;
        for (const coord of [...tp, ...gp]) {
          expect(Number.isFinite(coord)).toBe(true);
        }
        expect(tp[1]).toBeGreaterThanOrEqual(0);
        expect(gp[1]).toBeGreaterThanOrEqual(0);
        if (c.frames[i]!.truePos[2] > 0.05) {
          expect(tp[1]).toBeGreaterThanOrEqual(0.08);
        }
      }
    }

    // CC-01 GPS Spoofing must show clear 3D separation between truePoints and gpsPoints after faultOnsetSec
    const cc01 = HANDCRAFTED_CASES.find((c) => c.trueCause === 'gps_spoofing')!;
    const proj01 = projectTrajectoryToScene(cc01.frames);
    const lateIdx = cc01.frames.length - 3;
    const tp = proj01.truePoints[lateIdx]!;
    const gp = proj01.gpsPoints[lateIdx]!;
    const sceneSep = Math.hypot(tp[0] - gp[0], tp[1] - gp[1], tp[2] - gp[2]);
    expect(sceneSep).toBeGreaterThan(2.5);
  });

  it('builds exactly 3 ordered post-verdict markers across all 3 handcrafted cases', () => {
    for (const c of HANDCRAFTED_CASES) {
      const proj = projectTrajectoryToScene(c.frames);
      const markers = buildPostVerdictMarkers(c, proj);

      expect(markers).toHaveLength(3);
      expect(markers.map((m) => m.kind)).toEqual(['onset', 'peak', 'impact']);

      const [onset, peak, impact] = markers;
      expect(onset!.t).toBe(c.faultOnsetSec);
      expect(impact!.t).toBe(c.impactSec);
      expect(onset!.t).toBeLessThanOrEqual(peak!.t);
      expect(peak!.t).toBeLessThanOrEqual(impact!.t);

      for (const m of markers) {
        expect(m.t).toBeGreaterThanOrEqual(0);
        expect(m.t).toBeLessThanOrEqual(c.impactSec);
        expect(m.label.length).toBeGreaterThan(0);
        expect(m.scenePos[1]).toBeGreaterThanOrEqual(0);
      }

      const overview = computeReplayOverviewPreset(proj);
      expect(overview.position[1]).toBeGreaterThan(2);
      for (const v of [...overview.position, ...overview.target]) {
        expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});

it.each([NaN, Infinity, -Infinity])('rejects invalid replay time %s before projection', t => {
  expect(() => interpolateTelemetryFrame(HANDCRAFTED_CASES[0]!.frames, t)).toThrow(RangeError);
});

it('keeps each reconstruction marker on the reference track at its seek time', () => {
  for (const c of HANDCRAFTED_CASES) {
    const projection = projectTrajectoryToScene(c.frames);
    for (const marker of buildPostVerdictMarkers(c, projection)) {
      const frame = interpolateTelemetryFrame(c.frames, marker.t);
      expect(frame.t).toEqual(marker.t);
      expect(marker.scenePos).toEqual(projection.projectPoint(frame.truePos));
    }
  }
});
