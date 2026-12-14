import { getInvestigatorRank, isVerdictSolved, SOLVE_SCORE_THRESHOLD } from '../domain/scoring';
import type { CaseProgressRecord, InvestigatorRank, VerdictResult } from '../domain/types';

export const PROGRESS_STORAGE_KEY = 'crash_court_progress_v1';

export type ProgressMap = Record<string, CaseProgressRecord>;

const VALID_RANKS = new Set<InvestigatorRank>(['S', 'A', 'B', 'C', 'F']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidRank(value: unknown): value is InvestigatorRank {
  return typeof value === 'string' && VALID_RANKS.has(value as InvestigatorRank);
}

function parseProgressRecord(caseId: string, raw: unknown): CaseProgressRecord | null {
  if (!isPlainObject(raw)) {
    return null;
  }
  const bestScore = raw['bestScore'];
  const bestRank = raw['bestRank'];
  const solved = raw['solved'];
  const attempts = raw['attempts'];
  const lastAttemptAt = raw['lastAttemptAt'];

  if (
    !caseId || Object.hasOwn(Object.prototype, caseId) ||
    raw['caseId'] !== caseId ||
    typeof bestScore !== 'number' ||
    !Number.isInteger(bestScore) ||
    bestScore < 0 ||
    bestScore > 100 ||
    !isValidRank(bestRank) ||
    bestRank !== getInvestigatorRank(bestScore).rank ||
    solved !== (bestScore >= SOLVE_SCORE_THRESHOLD) ||
    typeof attempts !== 'number' ||
    !Number.isSafeInteger(attempts) ||
    attempts < 1 ||
    typeof lastAttemptAt !== 'string' ||
    !Number.isFinite(Date.parse(lastAttemptAt)) ||
    new Date(lastAttemptAt).toISOString() !== lastAttemptAt
  ) {
    return null;
  }

  return {
    caseId,
    bestScore,
    bestRank,
    solved,
    attempts,
    lastAttemptAt,
  };
}

export function parseProgressJson(rawJson: string | null): ProgressMap {
  if (!rawJson) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainObject(parsed)) {
      return {};
    }

    const clean: ProgressMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      const record = parseProgressRecord(key, value);
      if (record) {
        clean[key] = record;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function loadCaseProgress(): ProgressMap {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {};
    }
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    return parseProgressJson(raw);
  } catch {
    return {};
  }
}

export function saveCaseProgress(progress: ProgressMap): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

export function recordVerdictProgress(
  current: ProgressMap,
  caseId: string,
  result: VerdictResult,
  timestampIso = new Date().toISOString(),
): ProgressMap {
  const existing = current[caseId];
  const bestScore = Math.max(existing?.bestScore ?? 0, result.points.total);
  const bestRank = getInvestigatorRank(bestScore).rank;
  const solved = Boolean(existing?.solved || isVerdictSolved(result));

  const updated: ProgressMap = {
    ...current,
    [caseId]: {
      caseId,
      bestScore,
      bestRank,
      solved,
      attempts: (existing?.attempts ?? 0) + 1,
      lastAttemptAt: timestampIso,
    },
  };

  return updated;
}
