import { describe, expect, it } from 'vitest';
import { HANDCRAFTED_CASES } from '../../data/handcraftedCases';
import { buildTelemetryFrames, buildVibrationSpectrum } from '../telemetryBuilder';

describe('sample boundaries', () => {
  const sampleAt = () => HANDCRAFTED_CASES[0]!.frames[0]!;
  it('includes a partial final interval exactly once without sampling past impact', () => {
    const frames = buildTelemetryFrames({ durationSec: 1.3, stepSec: 0.5, sampleAt });
    expect(frames.map(f => f.t)).toEqual([0, 0.5, 1, 1.3]);
  });

  it.each([0, -1, NaN, Infinity])('rejects non-advancing or non-finite steps (%s)', step => {
    expect(() => buildTelemetryFrames({ durationSec: 1, stepSec: step, sampleAt })).toThrow(RangeError);
    expect(() => buildVibrationSpectrum([], 0, 0, 20, step)).toThrow(RangeError);
  });

  it('honours the upper bound in the dense low band and rejects zero bandwidth', () => {
    expect(buildVibrationSpectrum([], 0, undefined, 12).map(b => b.freqHz)).toEqual([8, 10, 12]);
    expect(() => buildVibrationSpectrum([{ freqHz: 10, amplitudeG: 1, bandwidthHz: 0 }])).toThrow(RangeError);
  });
});
