import { describe, expect, it } from 'vitest';
import { buildCaseShareUrl, parseCaseQuery } from '../urlSeed';

describe('urlSeed — parseCaseQuery and buildCaseShareUrl', () => {
  it('parses valid seed and difficulty parameters cleanly', () => {
    expect(parseCaseQuery('?seed=4821&diff=hard')).toEqual({
      seed: 4821,
      difficulty: 'hard',
    });
    expect(parseCaseQuery('seed=105&diff=EASY')).toEqual({
      seed: 105,
      difficulty: 'easy',
    });
    expect(parseCaseQuery('?seed=777')).toEqual({
      seed: 777,
      difficulty: 'medium',
    });
  });

  it('clamps out-of-range integer seeds and rejects malformed strings without throwing', () => {
    expect(parseCaseQuery('?seed=0&diff=hard')).toEqual({
      seed: 1,
      difficulty: 'hard',
    });
    expect(parseCaseQuery('?seed=-42&diff=easy')).toEqual({
      seed: 1,
      difficulty: 'easy',
    });
    expect(parseCaseQuery('?seed=99999999&diff=hard')).toEqual({
      seed: 999999,
      difficulty: 'hard',
    });
    expect(parseCaseQuery('?seed=42&diff=unknown')).toEqual({
      seed: 42,
      difficulty: 'medium',
    });

    expect(parseCaseQuery('')).toBeNull();
    expect(parseCaseQuery('???')).toBeNull();
    expect(parseCaseQuery('?diff=hard')).toBeNull();
    expect(parseCaseQuery('?seed=abc&diff=hard')).toBeNull();
    expect(parseCaseQuery('?seed=12.5&diff=easy')).toBeNull();
  });

  it('builds shareable URLs that round-trip back through parseCaseQuery', () => {
    const built = buildCaseShareUrl(4821, 'hard', 'https://example.com/crash-court/?foo=bar#old');
    const url = new URL(built);

    expect(url.origin + url.pathname).toBe('https://example.com/crash-court/');
    expect(url.hash).toBe('');
    expect(parseCaseQuery(url.search)).toEqual({
      seed: 4821,
      difficulty: 'hard',
    });
  });
});

it('rejects unsafe seed integers before normalization', () => {
  expect(parseCaseQuery('?seed=9007199254740993')).toBeNull();
});
