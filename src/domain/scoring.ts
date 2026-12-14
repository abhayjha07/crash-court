import type {
  CaseData,
  ClueDefinition,
  InvestigatorRank,
  VerdictResult,
  VerdictSubmission,
} from './types';

export const MAX_CAUSE_POINTS = 50;
export const MAX_RECALL_POINTS = 35;
export const MAX_PRECISION_POINTS = 15;
export const RED_HERRING_PENALTY = 7;
export const EXTRA_BENIGN_PENALTY = 4;
export const SOLVE_SCORE_THRESHOLD = 60;

export function getInvestigatorRank(totalScore: number): {
  rank: InvestigatorRank;
  rankLabel: string;
} {
  if (totalScore >= 90) {
    return { rank: 'S', rankLabel: 'Lead Investigator' };
  }
  if (totalScore >= 75) {
    return { rank: 'A', rankLabel: 'Senior Analyst' };
  }
  if (totalScore >= 60) {
    return { rank: 'B', rankLabel: 'Field Inspector' };
  }
  if (totalScore >= 40) {
    return { rank: 'C', rankLabel: 'Junior Analyst' };
  }
  return { rank: 'F', rankLabel: 'Case Dismissed' };
}

export function isVerdictSolved(result: VerdictResult): boolean {
  return result.causeCorrect && result.points.total >= SOLVE_SCORE_THRESHOLD;
}

export function evaluateVerdict(
  caseData: CaseData,
  submission: VerdictSubmission,
): VerdictResult {
  const uniquePinned = new Set(submission.pinnedClueIds);

  const primaryClues: ClueDefinition[] = [];
  const matchedPrimaryClues: ClueDefinition[] = [];
  const missedPrimaryClues: ClueDefinition[] = [];
  const flaggedRedHerrings: ClueDefinition[] = [];
  const extraBenignClues: ClueDefinition[] = [];

  for (const clue of caseData.clues) {
    const isPinned = uniquePinned.has(clue.id);

    if (clue.isPrimaryEvidence) {
      primaryClues.push(clue);
      if (isPinned) {
        matchedPrimaryClues.push(clue);
      } else {
        missedPrimaryClues.push(clue);
      }
    } else if (isPinned) {
      if (clue.isRedHerring) {
        flaggedRedHerrings.push(clue);
      } else {
        extraBenignClues.push(clue);
      }
    }
  }

  const causeCorrect = submission.selectedCause === caseData.trueCause;
  const causePoints = causeCorrect ? MAX_CAUSE_POINTS : 0;

  const totalPrimaryCount = primaryClues.length;
  const recallPoints =
    totalPrimaryCount > 0
      ? Math.round(MAX_RECALL_POINTS * (matchedPrimaryClues.length / totalPrimaryCount))
      : 0;

  let precisionPoints = 0;
  if (matchedPrimaryClues.length > 0) {
    const penalty =
      flaggedRedHerrings.length * RED_HERRING_PENALTY +
      extraBenignClues.length * EXTRA_BENIGN_PENALTY;
    precisionPoints = Math.max(0, Math.min(MAX_PRECISION_POINTS, MAX_PRECISION_POINTS - penalty));
  }

  const hits = matchedPrimaryClues.length;
  const noise = flaggedRedHerrings.length + extraBenignClues.length;
  const distractors = caseData.clues.length - totalPrimaryCount;
  // Compare hit rate with false-positive rate by cross multiplication.
  // A file without distractors has nothing to filter out.
  let evidenceStatus: VerdictResult['evidenceStatus'] = 'accepted';
  if (!hits) evidenceStatus = 'unsupported';
  else if (noise >= hits) evidenceStatus = 'no_majority';
  else if (distractors && hits * distractors <= noise * totalPrimaryCount) {
    evidenceStatus = 'unfiltered';
  }

  // Keep raw component scores for feedback even when the selection earns no credit.
  const total = causePoints + (evidenceStatus === 'accepted' ? recallPoints + precisionPoints : 0);
  const { rank, rankLabel } = getInvestigatorRank(total);

  return {
    evidenceStatus,
    causeCorrect,
    selectedCause: submission.selectedCause,
    trueCause: caseData.trueCause,
    points: {
      cause: causePoints,
      recall: recallPoints,
      precision: precisionPoints,
      total,
    },
    rank,
    rankLabel,
    matchedPrimaryClues,
    missedPrimaryClues,
    flaggedRedHerrings,
    extraBenignClues,
  };
}
