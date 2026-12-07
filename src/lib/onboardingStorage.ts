export const ONBOARDING_STORAGE_KEY = 'crash_court_onboarding_v1';

export interface OnboardingState {
  hasSeenManual: boolean;
  dismissedGuidedWalkthrough: boolean;
}

export const DEFAULT_ONBOARDING_STATE: OnboardingState = {
  hasSeenManual: false,
  dismissedGuidedWalkthrough: false,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseOnboardingJson(rawJson: string | null): OnboardingState {
  if (!rawJson) {
    return { ...DEFAULT_ONBOARDING_STATE };
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainObject(parsed)) {
      return { ...DEFAULT_ONBOARDING_STATE };
    }
    return {
      hasSeenManual:
        typeof parsed['hasSeenManual'] === 'boolean'
          ? parsed['hasSeenManual']
          : DEFAULT_ONBOARDING_STATE.hasSeenManual,
      dismissedGuidedWalkthrough:
        typeof parsed['dismissedGuidedWalkthrough'] === 'boolean'
          ? parsed['dismissedGuidedWalkthrough']
          : DEFAULT_ONBOARDING_STATE.dismissedGuidedWalkthrough,
    };
  } catch {
    return { ...DEFAULT_ONBOARDING_STATE };
  }
}

export function loadOnboardingState(): OnboardingState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_ONBOARDING_STATE };
    }
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return parseOnboardingJson(raw);
  } catch {
    return { ...DEFAULT_ONBOARDING_STATE };
  }
}

export function saveOnboardingState(state: OnboardingState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function markManualSeen(): OnboardingState {
  const current = loadOnboardingState();
  const next: OnboardingState = {
    ...current,
    hasSeenManual: true,
  };
  saveOnboardingState(next);
  return next;
}

export function setGuidedWalkthroughDismissed(dismissed: boolean): OnboardingState {
  const current = loadOnboardingState();
  const next: OnboardingState = {
    ...current,
    dismissedGuidedWalkthrough: dismissed,
  };
  saveOnboardingState(next);
  return next;
}

export function resetOnboardingState(): OnboardingState {
  const next: OnboardingState = { ...DEFAULT_ONBOARDING_STATE };
  saveOnboardingState(next);
  return next;
}
