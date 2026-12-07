import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ONBOARDING_STATE,
  ONBOARDING_STORAGE_KEY,
  loadOnboardingState,
  markManualSeen,
  parseOnboardingJson,
  resetOnboardingState,
  setGuidedWalkthroughDismissed,
} from '../onboardingStorage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('onboardingStorage', () => {
  beforeEach(() => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns default onboarding state when localStorage is empty or missing', () => {
    expect(loadOnboardingState()).toEqual(DEFAULT_ONBOARDING_STATE);
    expect(parseOnboardingJson(null)).toEqual(DEFAULT_ONBOARDING_STATE);
    expect(parseOnboardingJson('')).toEqual(DEFAULT_ONBOARDING_STATE);
  });

  it('persists manual seen and guided walkthrough dismissal cleanly', () => {
    const afterManual = markManualSeen();
    expect(afterManual).toEqual({
      hasSeenManual: true,
      dismissedGuidedWalkthrough: false,
    });
    expect(loadOnboardingState()).toEqual(afterManual);

    const afterDismiss = setGuidedWalkthroughDismissed(true);
    expect(afterDismiss).toEqual({
      hasSeenManual: true,
      dismissedGuidedWalkthrough: true,
    });
    expect(loadOnboardingState()).toEqual(afterDismiss);

    const reEnabled = setGuidedWalkthroughDismissed(false);
    expect(reEnabled).toEqual({
      hasSeenManual: true,
      dismissedGuidedWalkthrough: false,
    });
  });

  it('resets onboarding state cleanly back to defaults', () => {
    markManualSeen();
    setGuidedWalkthroughDismissed(true);

    const reset = resetOnboardingState();
    expect(reset).toEqual(DEFAULT_ONBOARDING_STATE);
    expect(loadOnboardingState()).toEqual(DEFAULT_ONBOARDING_STATE);
  });

  it('handles corrupted JSON or invalid field types without throwing', () => {
    expect(parseOnboardingJson('{broken-json')).toEqual(DEFAULT_ONBOARDING_STATE);
    expect(parseOnboardingJson('["unexpected-array"]')).toEqual(DEFAULT_ONBOARDING_STATE);
    expect(
      parseOnboardingJson(
        JSON.stringify({
          hasSeenManual: 'yes',
          dismissedGuidedWalkthrough: 123,
        }),
      ),
    ).toEqual(DEFAULT_ONBOARDING_STATE);

    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, '{corrupt');
    expect(loadOnboardingState()).toEqual(DEFAULT_ONBOARDING_STATE);
  });

  it('fails gracefully when window.localStorage throws', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem() {
          throw new Error('SecurityError');
        },
        setItem() {
          throw new Error('QuotaExceededError');
        },
      },
    });

    expect(loadOnboardingState()).toEqual(DEFAULT_ONBOARDING_STATE);
    expect(markManualSeen()).toEqual({
      hasSeenManual: true,
      dismissedGuidedWalkthrough: false,
    });
  });
});
