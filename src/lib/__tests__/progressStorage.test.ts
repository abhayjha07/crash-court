import { describe, expect, it } from 'vitest';
import { parseProgressJson } from '../progressStorage';

describe('progressStorage — parseProgressJson', () => {
  it('returns empty map for null, empty, or corrupted JSON', () => {
    expect(parseProgressJson(null)).toEqual({});
    expect(parseProgressJson('')).toEqual({});
    expect(parseProgressJson('{bad json')).toEqual({});
    expect(parseProgressJson('[]')).toEqual({});
  });

  it('filters out malformed records and preserves valid progress entries', () => {
    const raw = JSON.stringify({
      'cc-01-ghost-drift': {
        caseId: 'cc-01-ghost-drift',
        bestScore: 95,
        bestRank: 'S',
        solved: true,
        attempts: 1,
        lastAttemptAt: '2026-12-07T09:00:00.000Z',
      },
      'corrupt-score': {
        caseId: 'corrupt-score',
        bestScore: 150,
        bestRank: 'S',
        solved: true,
        attempts: 1,
        lastAttemptAt: '2026-12-07T09:00:00.000Z',
      },
      'corrupt-rank': {
        caseId: 'corrupt-rank',
        bestScore: 80,
        bestRank: 'Z',
        solved: true,
        attempts: 1,
        lastAttemptAt: '2026-12-07T09:00:00.000Z',
      },
    });

    const parsed = parseProgressJson(raw);
    expect(Object.keys(parsed)).toEqual(['cc-01-ghost-drift']);
    expect(parsed['cc-01-ghost-drift']?.bestScore).toBe(95);
    expect(parsed['cc-01-ghost-drift']?.bestRank).toBe('S');
    expect(parsed['cc-01-ghost-drift']?.solved).toBe(true);
  });
});

it('isolates inconsistent records and reserved keys without changing the map prototype', () => {
  const valid = { caseId: 'a', bestScore: 77, bestRank: 'A', attempts: 1,
    solved: true, lastAttemptAt: '2026-12-07T09:00:00.000Z' };
  const map = parseProgressJson(JSON.stringify({
    a: valid, b: valid, c: { ...valid, caseId: 'c', bestRank: 'S' },
    d: { ...valid, caseId: 'd', solved: false },
    ['__proto__']: { ...valid, caseId: '__proto__' },
  }));
  expect(map).toEqual({ a: valid });
  expect(Object.getPrototypeOf(map)).toBe(Object.prototype);
});

it.each([
  { lastAttemptAt: '2026-02-30T00:00:00.000Z' },
  { lastAttemptAt: '0' },
  { attempts: 1.25 },
  { attempts: Number.MAX_SAFE_INTEGER + 1 },
  { bestScore: 77.1 },
])('rejects invalid persisted fields %o', fields => {
  const record = { caseId: 'case', bestScore: 77, bestRank: 'A', solved: true,
    attempts: 1, lastAttemptAt: '2026-12-07T09:00:00.000Z', ...fields };
  expect(parseProgressJson(JSON.stringify({case: record}))).toEqual({});
});
