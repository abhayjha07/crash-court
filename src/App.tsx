import { useCallback, useEffect, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { CaseBrief } from './components/CaseBrief';
import { CaseDesk } from './components/CaseDesk';
import { FieldManualModal } from './components/FieldManualModal';
import { ResultScreen } from './components/ResultScreen';
import { Workspace } from './components/Workspace';
import { HANDCRAFTED_CASES, getCaseById } from './data/handcraftedCases';
import { MAX_SEED, MIN_SEED, generateCase, isProceduralCaseId } from './domain/caseGenerator';
import { evaluateVerdict } from './domain/scoring';
import type { CaseData, CauseId, Difficulty, VerdictResult } from './domain/types';
import {
  type OnboardingState,
  loadOnboardingState,
  markManualSeen,
  resetOnboardingState,
  setGuidedWalkthroughDismissed,
} from './lib/onboardingStorage';
import {
  type ProgressMap,
  loadCaseProgress,
  recordVerdictProgress,
} from './lib/progressStorage';
import { parseCaseQuery, syncUrlToCase } from './lib/urlSeed';

type Screen =
  | { kind: 'desk' }
  | { kind: 'brief'; caseId: string }
  | { kind: 'workspace'; caseId: string; reviewMode: boolean; initialTimeSec?: number }
  | { kind: 'result'; caseId: string };

interface InitialRouteState {
  screen: Screen;
  generatedCases: Record<string, CaseData>;
}

function getInitialRouteState(): InitialRouteState {
  if (typeof window === 'undefined') {
    return { screen: { kind: 'desk' }, generatedCases: {} };
  }
  const parsed = parseCaseQuery(window.location.search);
  if (!parsed) {
    return { screen: { kind: 'desk' }, generatedCases: {} };
  }
  const generated = generateCase(parsed.seed, parsed.difficulty);
  return {
    screen: { kind: 'brief', caseId: generated.id },
    generatedCases: { [generated.id]: generated },
  };
}

export function App() {
  const [initialRoute] = useState<InitialRouteState>(() => getInitialRouteState());
  const [screen, setScreen] = useState<Screen>(initialRoute.screen);
  const [generatedCases, setGeneratedCases] = useState<Record<string, CaseData>>(
    initialRoute.generatedCases,
  );
  const [progressByCase, setProgressByCase] = useState<ProgressMap>(() => loadCaseProgress());
  const [onboarding, setOnboarding] = useState<OnboardingState>(() => loadOnboardingState());
  const [isManualOpen, setIsManualOpen] = useState<boolean>(
    () => initialRoute.screen.kind === 'desk' && !loadOnboardingState().hasSeenManual,
  );
  const [manualTab, setManualTab] = useState<'steps' | 'causes'>('steps');
  const autoOpenedManualRef = useRef(
    initialRoute.screen.kind === 'desk' && !loadOnboardingState().hasSeenManual,
  );
  const resetDuringManualSessionRef = useRef(false);
  const [pinnedByCase, setPinnedByCase] = useState<Record<string, ReadonlySet<string>>>({});
  const [resultsByCase, setResultsByCase] = useState<Record<string, VerdictResult>>({});

  useEffect(() => {
    if (screen.kind === 'desk' && !onboarding.hasSeenManual && !autoOpenedManualRef.current) {
      autoOpenedManualRef.current = true;
      setManualTab('steps');
      setIsManualOpen(true);
    }
  }, [screen.kind, onboarding.hasSeenManual]);

  const handleOpenManual = useCallback((initialTab: 'steps' | 'causes' = 'steps') => {
    resetDuringManualSessionRef.current = false;
    setManualTab(initialTab);
    setIsManualOpen(true);
  }, []);

  const handleCloseManual = useCallback(() => {
    setIsManualOpen(false);
    if (!resetDuringManualSessionRef.current) {
      setOnboarding(markManualSeen());
    }
    resetDuringManualSessionRef.current = false;
  }, []);

  const handleResetWalkthrough = useCallback(() => {
    resetDuringManualSessionRef.current = true;
    setOnboarding(resetOnboardingState());
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key.toLowerCase() !== 'h') {
        return;
      }
      if (isManualOpen) {
        event.preventDefault();
        handleCloseManual();
        return;
      }
      if (document.querySelector('dialog[open]') !== null) {
        return;
      }
      event.preventDefault();
      handleOpenManual('steps');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isManualOpen, handleCloseManual, handleOpenManual]);

  const resolveCaseById = (caseId: string): CaseData | undefined =>
    generatedCases[caseId] ?? getCaseById(caseId);

  const activeCase =
    screen.kind === 'desk' ? undefined : resolveCaseById(screen.caseId);

  useEffect(() => {
    syncUrlToCase(screen.kind === 'desk' ? null : (activeCase ?? null));
  }, [screen.kind, activeCase]);

  const activePins =
    activeCase ? (pinnedByCase[activeCase.id] ?? new Set<string>()) : new Set<string>();

  const activeResult = activeCase ? resultsByCase[activeCase.id] : undefined;

  const handleOpenGeneratedCase = (seed: number, difficulty: Difficulty) => {
    const created = generateCase(seed, difficulty);
    setGeneratedCases((prev) => ({ ...prev, [created.id]: created }));
    setScreen({ kind: 'brief', caseId: created.id });
  };

  const handleTogglePin = (caseId: string, clueId: string) => {
    setPinnedByCase((prev) => {
      const current = prev[caseId] ?? new Set<string>();
      const next = new Set(current);
      if (next.has(clueId)) {
        next.delete(clueId);
      } else {
        next.add(clueId);
      }
      return { ...prev, [caseId]: next };
    });
  };

  const handleClearPins = (caseId: string) => {
    setPinnedByCase((prev) => ({
      ...prev,
      [caseId]: new Set<string>(),
    }));
  };

  const handleSubmitVerdict = (caseId: string, selectedCause: CauseId) => {
    const targetCase = resolveCaseById(caseId);
    if (!targetCase) {
      return;
    }
    const pins = Array.from(pinnedByCase[caseId] ?? []);
    const result = evaluateVerdict(targetCase, {
      selectedCause,
      pinnedClueIds: pins,
    });

    setResultsByCase((prev) => ({ ...prev, [caseId]: result }));
    setProgressByCase((prev) => recordVerdictProgress(prev, caseId, result));
    setScreen({ kind: 'result', caseId });
  };

  const handleRetryCase = (caseId: string) => {
    setPinnedByCase((prev) => ({ ...prev, [caseId]: new Set<string>() }));
    setResultsByCase((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    setScreen({ kind: 'workspace', caseId, reviewMode: false, initialTimeSec: 0 });
  };

  const getNextCase = (caseId: string) => {
    if (isProceduralCaseId(caseId)) {
      return undefined;
    }
    const idx = HANDCRAFTED_CASES.findIndex((c) => c.id === caseId);
    if (idx < 0 || idx + 1 >= HANDCRAFTED_CASES.length) {
      return undefined;
    }
    return HANDCRAFTED_CASES[idx + 1];
  };

  const nextCase = activeCase ? getNextCase(activeCase.id) : undefined;

  return (
    <div
      className={`min-h-screen text-[#E8DCC2] ${
        screen.kind === 'workspace' ? 'bg-[#1A1612]' : 'desk-surface'
      }`}
    >
      {screen.kind !== 'workspace' && (
        <AppHeader
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onOpenManual={() => handleOpenManual('steps')}
        />
      )}

      {screen.kind === 'desk' || !activeCase ? (
        <CaseDesk
          cases={HANDCRAFTED_CASES}
          progressByCase={progressByCase}
          onSelectCase={(caseId) => setScreen({ kind: 'brief', caseId })}
          onGenerateCase={handleOpenGeneratedCase}
        />
      ) : screen.kind === 'brief' ? (
        <CaseBrief
          caseData={activeCase}
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onEnterWorkspace={() =>
            setScreen({
              kind: 'workspace',
              caseId: activeCase.id,
              reviewMode: false,
              initialTimeSec: 0,
            })
          }
        />
      ) : screen.kind === 'result' && activeResult ? (
        <ResultScreen
          key={activeCase.id}
          caseData={activeCase}
          result={activeResult}
          nextCase={nextCase}
          onInspectFaultMoment={() =>
            setScreen({
              kind: 'workspace',
              caseId: activeCase.id,
              reviewMode: true,
              initialTimeSec: activeCase.faultOnsetSec,
            })
          }
          onRetryCase={() => handleRetryCase(activeCase.id)}
          onNextCase={
            nextCase ? () => setScreen({ kind: 'brief', caseId: nextCase.id }) : undefined
          }
          onNewRandomCase={
            isProceduralCaseId(activeCase.id)
              ? () => {
                  const randomSeed = Math.floor(Math.random() * MAX_SEED) + MIN_SEED;
                  handleOpenGeneratedCase(randomSeed, activeCase.difficulty);
                }
              : undefined
          }
          onBackToDesk={() => setScreen({ kind: 'desk' })}
        />
      ) : (
        <Workspace
          key={activeCase.id}
          caseData={activeCase}
          pinnedClueIds={activePins}
          postVerdictReview={Boolean(activeResult) && screen.kind === 'workspace' && screen.reviewMode}
          initialTimeSec={screen.kind === 'workspace' ? (screen.initialTimeSec ?? 0) : 0}
          dismissedGuidedWalkthrough={onboarding.dismissedGuidedWalkthrough}
          onDismissGuidedWalkthrough={() => setOnboarding(setGuidedWalkthroughDismissed(true))}
          onOpenManual={handleOpenManual}
          onTogglePin={(clueId) => handleTogglePin(activeCase.id, clueId)}
          onClearPins={() => handleClearPins(activeCase.id)}
          onSubmitVerdict={(selectedCause) =>
            handleSubmitVerdict(activeCase.id, selectedCause)
          }
          onViewReport={
            activeResult ? () => setScreen({ kind: 'result', caseId: activeCase.id }) : undefined
          }
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onOpenBrief={() => setScreen({ kind: 'brief', caseId: activeCase.id })}
        />
      )}

      <FieldManualModal
        isOpen={isManualOpen}
        initialTab={manualTab}
        onClose={handleCloseManual}
        onResetWalkthrough={handleResetWalkthrough}
      />
    </div>
  );
}

export default App;
