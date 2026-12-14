import { describe, expect, it } from 'vitest';
import { HANDCRAFTED_CASES } from '../../data/handcraftedCases';
import { evaluateVerdict, getInvestigatorRank, isVerdictSolved } from '../scoring';
import type { CaseData } from '../types';

describe('Scoring Engine — evaluateVerdict', () => {
  it('awards 100/100 Rank S for perfect verdicts across all handcrafted cases', () => {
    for (const c of HANDCRAFTED_CASES) {
      const primaryIds = c.clues.filter((clue) => clue.isPrimaryEvidence).map((clue) => clue.id);
      const result = evaluateVerdict(c, {
        selectedCause: c.trueCause,
        pinnedClueIds: primaryIds,
      });

      expect(result.causeCorrect).toBe(true);
      expect(result.points).toEqual({
        cause: 50,
        recall: 35,
        precision: 15,
        total: 100,
      });
      expect(result.rank).toBe('S');
      expect(result.rankLabel).toBe('Lead Investigator');
      expect(result.matchedPrimaryClues).toHaveLength(primaryIds.length);
      expect(result.missedPrimaryClues).toHaveLength(0);
      expect(result.flaggedRedHerrings).toHaveLength(0);
      expect(result.extraBenignClues).toHaveLength(0);
      expect(isVerdictSolved(result)).toBe(true);
    }
  });

  it('penalizes "pin-everything" submissions so pinning all clues scores strictly < 100', () => {
    for (const c of HANDCRAFTED_CASES) {
      const allIds = c.clues.map((clue) => clue.id);
      const result = evaluateVerdict(c, {
        selectedCause: c.trueCause,
        pinnedClueIds: allIds,
      });

      expect(result.points.cause).toBe(50);
      expect(result.points.recall).toBe(35);
      expect(result.points.precision).toBeLessThan(15);
      expect(result.points.total).toBeLessThan(100);
      expect(result.flaggedRedHerrings.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('awards 50/100 (no free precision points) when submitting zero clues with correct cause', () => {
    const c = HANDCRAFTED_CASES[0]!;
    const result = evaluateVerdict(c, {
      selectedCause: c.trueCause,
      pinnedClueIds: [],
    });

    expect(result.causeCorrect).toBe(true);
    expect(result.points).toEqual({
      cause: 50,
      recall: 0,
      precision: 0,
      total: 50,
    });
    expect(result.rank).toBe('C');
    expect(result.rankLabel).toBe('Junior Analyst');
    expect(isVerdictSolved(result)).toBe(false);
  });

  it('caps wrong-cause submission with all primary clues pinned at 50/100', () => {
    const c = HANDCRAFTED_CASES[0]!;
    const primaryIds = c.clues.filter((clue) => clue.isPrimaryEvidence).map((clue) => clue.id);
    const wrongCause = c.trueCause === 'gps_spoofing' ? 'mechanical_fault' : 'gps_spoofing';

    const result = evaluateVerdict(c, {
      selectedCause: wrongCause,
      pinnedClueIds: primaryIds,
    });

    expect(result.causeCorrect).toBe(false);
    expect(result.points).toEqual({
      cause: 0,
      recall: 35,
      precision: 15,
      total: 50,
    });
    expect(result.rank).toBe('C');
    expect(isVerdictSolved(result)).toBe(false);
  });

  it('clamps precision penalty at 0 and handles partial recall, extra benign clues, and zero-primary noise', () => {
    const base = HANDCRAFTED_CASES[0]!;
    const caseWithExtraBenign: CaseData = {
      ...base,
      clues: [
        ...base.clues,
        {
          id: 'cc01-extra-benign',
          panel: 'timeline',
          subsystem: 'battery',
          timestamp: 5.0,
          label: 'Normal Battery Voltage',
          summary: 'Battery stays within 15.6–15.9 V.',
          isPrimaryEvidence: false,
          isRedHerring: false,
          explanation: 'Routine nominal battery reading.',
        },
      ],
    };

    const primaryIds = caseWithExtraBenign.clues
      .filter((clue) => clue.isPrimaryEvidence)
      .map((clue) => clue.id);
    const redHerringIds = caseWithExtraBenign.clues
      .filter((clue) => clue.isRedHerring)
      .map((clue) => clue.id);

    // 1 primary + 2 red herrings (-14) + 1 extra benign (-4) => clamped to 0
    const clampedResult = evaluateVerdict(caseWithExtraBenign, {
      selectedCause: caseWithExtraBenign.trueCause,
      pinnedClueIds: [primaryIds[0]!, ...redHerringIds, 'cc01-extra-benign'],
    });
    expect(clampedResult.points.recall).toBe(Math.round(35 * (1 / primaryIds.length)));
    expect(clampedResult.points.precision).toBe(0);
    expect(clampedResult.extraBenignClues).toHaveLength(1);
    expect(clampedResult.flaggedRedHerrings).toHaveLength(2);

    // 2 primary + 1 extra benign (-4) => 11 precision
    const benignDeductionResult = evaluateVerdict(caseWithExtraBenign, {
      selectedCause: caseWithExtraBenign.trueCause,
      pinnedClueIds: [primaryIds[0]!, primaryIds[1]!, 'cc01-extra-benign'],
    });
    expect(benignDeductionResult.points.precision).toBe(11);

    // Only noise pinned (0 primary) => precision 0
    const noiseOnlyResult = evaluateVerdict(caseWithExtraBenign, {
      selectedCause: caseWithExtraBenign.trueCause,
      pinnedClueIds: [...redHerringIds],
    });
    expect(noiseOnlyResult.points.recall).toBe(0);
    expect(noiseOnlyResult.points.precision).toBe(0);
  });

  it('deduplicates repeated clue IDs and ignores unknown IDs safely', () => {
    const c = HANDCRAFTED_CASES[1]!;
    const primaryIds = c.clues.filter((clue) => clue.isPrimaryEvidence).map((clue) => clue.id);
    const redHerringId = c.clues.find((clue) => clue.isRedHerring)!.id;

    const cleanResult = evaluateVerdict(c, {
      selectedCause: c.trueCause,
      pinnedClueIds: [...primaryIds, redHerringId],
    });

    const duplicatedResult = evaluateVerdict(c, {
      selectedCause: c.trueCause,
      pinnedClueIds: [
        ...primaryIds,
        ...primaryIds,
        redHerringId,
        redHerringId,
        'non-existent-clue-id',
      ],
    });

    expect(duplicatedResult.points).toEqual(cleanResult.points);
    expect(duplicatedResult.matchedPrimaryClues).toHaveLength(
      cleanResult.matchedPrimaryClues.length,
    );
    expect(duplicatedResult.flaggedRedHerrings).toHaveLength(1);
  });

  it('maps score boundaries to the expected investigator ranks', () => {
    expect(getInvestigatorRank(100).rank).toBe('S');
    expect(getInvestigatorRank(90).rank).toBe('S');
    expect(getInvestigatorRank(89).rank).toBe('A');
    expect(getInvestigatorRank(75).rank).toBe('A');
    expect(getInvestigatorRank(74).rank).toBe('B');
    expect(getInvestigatorRank(60).rank).toBe('B');
    expect(getInvestigatorRank(59).rank).toBe('C');
    expect(getInvestigatorRank(40).rank).toBe('C');
    expect(getInvestigatorRank(39).rank).toBe('F');
    expect(getInvestigatorRank(0).rank).toBe('F');
  });
});

it('requires support even with a correct hypothesis across every fixture and pin subset', () => {
  for (const c of HANDCRAFTED_CASES) {
    for (let mask = 0; mask < 2 ** c.clues.length; mask++) {
      const pins = c.clues.filter((_, i) => mask & (1 << i));
      const result = evaluateVerdict(c, { selectedCause: c.trueCause, pinnedClueIds: pins.map(p => p.id) });
      const supported = pins.some(pin => pin.isPrimaryEvidence);
      expect(isVerdictSolved(result)).toBe(supported && result.points.total >= 60);
      expect(result.points.total === 100).toBe(
        pins.every(pin => pin.isPrimaryEvidence) && c.clues.every(clue => !clue.isPrimaryEvidence || pins.includes(clue)),
      );
    }
  }
});

it('cannot close any handcrafted case by pinning the entire file', () => {
  for (const c of HANDCRAFTED_CASES) {
    const result = evaluateVerdict(c, { selectedCause: c.trueCause, pinnedClueIds: c.clues.map(x => x.id) });
    expect(result.points.total, c.title).toBe(50);
    expect(isVerdictSolved(result)).toBe(false);
  }
});

it('accepts any clean primary, rejects a tied selection and tolerates a selective mixed file', () => {
  const c = HANDCRAFTED_CASES[0]!;
  const primary = c.clues.filter(x => x.isPrimaryEvidence).map(x => x.id);
  const noise = c.clues.find(x => !x.isPrimaryEvidence)!.id;
  const score = (ids: string[]) => evaluateVerdict(c, { selectedCause: c.trueCause, pinnedClueIds: ids });
  for (const id of primary) expect(score([id]).points.total).toBe(77);
  expect(score([primary[0]!, noise]).points.total).toBe(50);
  expect(score([primary[0]!, primary[1]!, noise]).evidenceStatus).toBe('accepted');
  expect(score([...primary, noise, noise, 'missing'])).toEqual(score([...primary, noise]));
});

it('does not invent a filtering requirement for a fixture with only primary observations', () => {
  const base = HANDCRAFTED_CASES[0]!;
  const c = { ...base, clues: base.clues.filter(x => x.isPrimaryEvidence) };
  const result = evaluateVerdict(c, {selectedCause: c.trueCause, pinnedClueIds: c.clues.map(x => x.id)});
  expect(result.points.total).toBe(100);
});
