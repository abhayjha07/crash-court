import { useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { CaseBrief } from './components/CaseBrief';
import { CaseDesk } from './components/CaseDesk';
import { ResultScreen } from './components/ResultScreen';
import { Workspace } from './components/Workspace';
import { HANDCRAFTED_CASES, getCaseById } from './data/handcraftedCases';
import { evaluateVerdict } from './domain/scoring';
import type { CauseId, VerdictResult } from './domain/types';
import {
  type ProgressMap,
  loadCaseProgress,
  recordVerdictProgress,
} from './lib/progressStorage';

type Screen =
  | { kind: 'desk' }
  | { kind: 'brief'; caseId: string }
  | { kind: 'workspace'; caseId: string; reviewMode: boolean; initialTimeSec?: number }
  | { kind: 'result'; caseId: string };

export function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'desk' });
  const [progressByCase, setProgressByCase] = useState<ProgressMap>(() => loadCaseProgress());
  const [pinnedByCase, setPinnedByCase] = useState<Record<string, ReadonlySet<string>>>({});
  const [resultsByCase, setResultsByCase] = useState<Record<string, VerdictResult>>({});

  const activeCase =
    screen.kind === 'desk' ? undefined : getCaseById(screen.caseId);

  const activePins =
    activeCase ? (pinnedByCase[activeCase.id] ?? new Set<string>()) : new Set<string>();

  const activeResult = activeCase ? resultsByCase[activeCase.id] : undefined;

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
    const targetCase = getCaseById(caseId);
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
    const idx = HANDCRAFTED_CASES.findIndex((c) => c.id === caseId);
    if (idx < 0 || idx + 1 >= HANDCRAFTED_CASES.length) {
      return undefined;
    }
    return HANDCRAFTED_CASES[idx + 1];
  };

  const nextCase = activeCase ? getNextCase(activeCase.id) : undefined;

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E5E7EB]">
      <AppHeader />

      {screen.kind === 'desk' || !activeCase ? (
        <CaseDesk
          cases={HANDCRAFTED_CASES}
          progressByCase={progressByCase}
          onSelectCase={(caseId) => setScreen({ kind: 'brief', caseId })}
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
          onBackToDesk={() => setScreen({ kind: 'desk' })}
        />
      ) : (
        <Workspace
          key={activeCase.id}
          caseData={activeCase}
          pinnedClueIds={activePins}
          postVerdictReview={Boolean(activeResult) && screen.kind === 'workspace' && screen.reviewMode}
          initialTimeSec={screen.kind === 'workspace' ? (screen.initialTimeSec ?? 0) : 0}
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
    </div>
  );
}

export default App;
