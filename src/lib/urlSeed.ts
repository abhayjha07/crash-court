import { isProceduralCaseId, normalizeCaseSeed } from '../domain/caseGenerator';
import type { CaseData, Difficulty } from '../domain/types';

export interface ParsedSeedQuery {
  seed: number;
  difficulty: Difficulty;
}

function parseDifficulty(raw: string | null): Difficulty {
  if (raw === 'easy' || raw === 'medium' || raw === 'hard') {
    return raw;
  }
  return 'medium';
}

export function parseCaseQuery(search: string): ParsedSeedQuery | null {
  try {
    const cleaned = search.startsWith('?') ? search.slice(1) : search;
    if (!cleaned) {
      return null;
    }
    const params = new URLSearchParams(cleaned);
    const rawSeed = params.get('seed')?.trim();
    if (!rawSeed || !/^-?\d+$/.test(rawSeed)) {
      return null;
    }
    const parsedNum = Number(rawSeed);
    if (!Number.isSafeInteger(parsedNum)) {
      return null;
    }
    const seed = normalizeCaseSeed(parsedNum);
    const difficulty = parseDifficulty(params.get('diff')?.trim().toLowerCase() ?? null);
    return { seed, difficulty };
  } catch {
    return null;
  }
}

export function buildCaseShareUrl(
  seed: number,
  difficulty: Difficulty,
  baseHref?: string,
): string {
  const cleanSeed = normalizeCaseSeed(seed);
  const fallbackBase =
    typeof window !== 'undefined' ? window.location.href : 'https://crash-court.local/';
  const url = new URL(baseHref ?? fallbackBase);
  url.search = '';
  url.hash = '';
  url.searchParams.set('seed', String(cleanSeed));
  url.searchParams.set('diff', difficulty);
  return url.toString();
}

export function syncUrlToCase(caseData: CaseData | null): void {
  try {
    if (typeof window === 'undefined' || !window.history?.replaceState) {
      return;
    }
    const url = new URL(window.location.href);
    if (caseData && isProceduralCaseId(caseData.id)) {
      url.searchParams.set('seed', String(caseData.seed));
      url.searchParams.set('diff', caseData.difficulty);
    } else {
      url.searchParams.delete('seed');
      url.searchParams.delete('diff');
    }
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Ignore history API restrictions in sandboxed environments
  }
}
