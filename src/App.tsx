import { useCallback, useEffect, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { CaseBrief } from './components/CaseBrief';
import { CaseDesk } from './components/CaseDesk';
import { FieldManualModal } from './components/FieldManualModal';
import { ReconHudOverlay } from './components/ReconHudOverlay';
import { ResultScreen } from './components/ResultScreen';
import { Workspace } from './components/Workspace';
import { SceneContainer, type SceneQualityMode } from './components/scene/SceneContainer';
import { HANDCRAFTED_CASES, getCaseById } from './data/handcraftedCases';
import { MAX_SEED, MIN_SEED, generateCase, isProceduralCaseId } from './domain/caseGenerator';
import { evaluateVerdict } from './domain/scoring';
import { getSubsystemMeta } from './domain/subsystems';
import type {
  CaseData,
  CauseId,
  ComponentId,
  Difficulty,
  EvidencePanelId,
  VerdictResult,
} from './domain/types';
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
  saveCaseProgress,
} from './lib/progressStorage';
import { isAudioEnabled, playHoverTick, playInspectPing, toggleAudioEnabled } from './lib/soundFx';
import { parseCaseQuery, syncUrlToCase } from './lib/urlSeed';
import { useFlightPlayback } from './lib/useFlightPlayback';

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
  const [saveFailed, setSaveFailed] = useState(false);
  const [progressByCase, setProgressByCase] = useState<ProgressMap>(() => loadCaseProgress());
  const [onboarding, setOnboarding] = useState<OnboardingState>(() => loadOnboardingState());
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualTab, setManualTab] = useState<'steps' | 'causes'>('steps');
  const resetDuringManualSessionRef = useRef(false);

  const [pinnedByCase, setPinnedByCase] = useState<Record<string, ReadonlySet<string>>>({});
  const [resultsByCase, setResultsByCase] = useState<Record<string, VerdictResult>>({});

  // Attract Mode Home Menu Preview State
  const [previewCase, setPreviewCase] = useState<CaseData>(HANDCRAFTED_CASES[0]!);
  const [previewIndex, setPreviewIndex] = useState(0);

  // Recon HUD Optics & Audio State
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => isAudioEnabled());
  const [scanlinesEnabled, setScanlinesEnabled] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const yawDegRef = useRef<number>(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Persistent Live 3D Scene & Workspace Inspection State
  const [workspaceSceneMode, setWorkspaceSceneMode] = useState<'wreckage' | 'replay'>('wreckage');
  const [activePanel, setActivePanel] = useState<EvidencePanelId>('flight_path');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedSubsystem, setSelectedSubsystem] = useState<ComponentId | null>(null);
  const [hoveredSubsystem, setHoveredSubsystem] = useState<ComponentId | null>(null);
  const [inspectedSubsystems, setInspectedSubsystems] = useState<ReadonlySet<ComponentId>>(
    () => new Set<ComponentId>(),
  );
  const [focusSeq, setFocusSeq] = useState(0);
  const [resetCameraSeq, setResetCameraSeq] = useState(0);
  const [xrayMode, setXrayMode] = useState(false);
  const [qualityMode, setQualityMode] = useState<SceneQualityMode>('high');
  const [showGpsTrack, setShowGpsTrack] = useState(true);
  const [followDrone, setFollowDrone] = useState(false);
  const [force2DOnly, setForce2DOnly] = useState(false);
  const [show2DActive, setShow2DActive] = useState(false);

  const resolveCaseById = (caseId: string): CaseData | undefined =>
    generatedCases[caseId] ?? getCaseById(caseId);

  const activeCase =
    screen.kind === 'desk' ? undefined : resolveCaseById(screen.caseId);

  const backdropCase = activeCase ?? previewCase;
  const maxDurationSec = backdropCase.flightDurationSec;

  const {
    currentTimeSec,
    setCurrentTimeSec,
    isPlaying,
    setIsPlaying,
    speed,
    setSpeed,
    seek,
    reset: resetPlayback,
    togglePlay,
  } = useFlightPlayback({
    durationSec: maxDurationSec,
    initialTimeSec: 0,
    enableSpaceShortcut: screen.kind === 'workspace',
  });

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

  useEffect(() => {
    if (screen.kind !== 'workspace') setIsPlaying(false);
    syncUrlToCase(screen.kind === 'desk' ? null : (activeCase ?? null));
  }, [screen.kind, activeCase, setIsPlaying]);

  const activePins =
    activeCase ? (pinnedByCase[activeCase.id] ?? new Set<string>()) : new Set<string>();
  const activeResult = activeCase ? resultsByCase[activeCase.id] : undefined;

  const openWorkspaceSession = useCallback(
    (caseId: string, reviewMode: boolean, initialTimeSec = 0) => {
      const target = generatedCases[caseId] ?? getCaseById(caseId);
      const maxT = target?.flightDurationSec ?? 30;
      setWorkspaceSceneMode(reviewMode ? 'replay' : 'wreckage');
      setActivePanel('flight_path');
      setIsDrawerOpen(false);
      setSelectedSubsystem(null);
      setHoveredSubsystem(null);
      setInspectedSubsystems(new Set<ComponentId>());
      setFocusSeq(0);
      setResetCameraSeq(0);
      setIsPlaying(false);
      setCurrentTimeSec(Math.min(maxT, Math.max(0, initialTimeSec)));
      setScreen({ kind: 'workspace', caseId, reviewMode, initialTimeSec });
    },
    [generatedCases, setCurrentTimeSec, setIsPlaying],
  );

  const handleOpenGeneratedCase = (seed: number, difficulty: Difficulty) => {
    const created = generateCase(seed, difficulty);
    setGeneratedCases((prev) => ({ ...prev, [created.id]: created }));
    setPreviewCase(created);
    setScreen({ kind: 'brief', caseId: created.id });
  };

  const handleSelectSubsystem = useCallback(
    (subsystemId: ComponentId, defaultPanel?: EvidencePanelId) => {
      playInspectPing();
      const targetPanel = defaultPanel ?? getSubsystemMeta(subsystemId).defaultPanel;
      setSelectedSubsystem(subsystemId);
      setActivePanel(targetPanel);
      setIsDrawerOpen(true);
      setFocusSeq((prev) => prev + 1);
      setInspectedSubsystems((prev) => {
        if (prev.has(subsystemId)) {
          return prev;
        }
        const next = new Set(prev);
        next.add(subsystemId);
        return next;
      });
    },
    [],
  );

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
    const progress = recordVerdictProgress(progressByCase, caseId, result);
    setProgressByCase(progress);
    setSaveFailed(!saveCaseProgress(progress));
    setIsPlaying(false);
    setScreen({ kind: 'result', caseId });
  };

  const handleRetryCase = (caseId: string) => {
    setPinnedByCase((prev) => ({ ...prev, [caseId]: new Set<string>() }));
    setResultsByCase((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    openWorkspaceSession(caseId, false, 0);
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
  const handleToggleAudio = useCallback(() => {
    setAudioEnabled(toggleAudioEnabled());
  }, []);

  const lastHoveredPartRef = useRef<ComponentId | null>(null);
  const handleHoverSubsystem = useCallback((id: ComponentId | null) => {
    if (id && id !== lastHoveredPartRef.current) {
      playHoverTick();
    }
    lastHoveredPartRef.current = id;
    setHoveredSubsystem(id);
  }, []);

  const handleYawChange = useCallback((yawDeg: number) => {
    yawDegRef.current = yawDeg;
  }, []);

  const postVerdictReview =
    Boolean(activeResult) && screen.kind === 'workspace' && screen.reviewMode;
  const showPersistentBackdrop = screen.kind !== 'result';

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-[#F2F0EA]">
      {/* Persistent Living 3D / 2D Recon Scene Across Home, Brief, and Workspace */}
      {showPersistentBackdrop && (
        <>
          <div className="fixed inset-0 z-0">
            <SceneContainer
              caseData={backdropCase}
              sceneMode={screen.kind === 'workspace' ? workspaceSceneMode : 'attract'}
              previewIndex={previewIndex}
              onSceneModeChange={(mode) => {
                if (mode !== 'attract') {
                  setWorkspaceSceneMode(mode);
                }
              }}
              headless={true}
              currentTimeSec={currentTimeSec}
              showVerdictMarkers={postVerdictReview}
              selectedSubsystem={selectedSubsystem}
              inspectedSubsystems={inspectedSubsystems}
              focusSeq={focusSeq}
              focusFromExternal={true}
              resetCameraSeq={resetCameraSeq}
              xrayMode={xrayMode}
              onXrayModeChange={setXrayMode}
              qualityMode={qualityMode}
              onQualityModeChange={setQualityMode}
              showGpsTrack={showGpsTrack}
              onShowGpsTrackChange={setShowGpsTrack}
              followDrone={followDrone}
              onFollowDroneChange={setFollowDrone}
              force2DOnly={force2DOnly}
              onForce2DOnlyChange={setForce2DOnly}
              onHoverSubsystemChange={handleHoverSubsystem}
              onWebGLStatusChange={({ show2D }) => setShow2DActive(show2D)}
              onYawChange={handleYawChange}
              onSelectSubsystem={(id) => handleSelectSubsystem(id)}
              onJumpToTime={seek}
            />
          </div>

          <ReconHudOverlay
            yawDegRef={yawDegRef}
            elapsedSec={elapsedSec}
            audioEnabled={audioEnabled}
            onToggleAudio={handleToggleAudio}
            scanlinesEnabled={scanlinesEnabled}
            onToggleScanlines={() => setScanlinesEnabled((prev) => !prev)}
            showTopStatus={screen.kind !== 'workspace'}
          />
        </>
      )}

      {saveFailed && screen.kind === 'result' && (
        <div role="alert" className="border-b border-[#e2b753] bg-black p-3 text-center text-sm text-[#e2b753]">
          Couldn’t save progress to this browser. Your score is available in this tab only.
          <button className="ml-3 underline" onClick={() => setSaveFailed(!saveCaseProgress(progressByCase))}>Retry save</button>
        </div>
      )}
      {screen.kind === 'result' && (
        <AppHeader
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onOpenManual={() => handleOpenManual('steps')}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
        />
      )}

      {screen.kind === 'desk' || !activeCase ? (
        <CaseDesk
          cases={HANDCRAFTED_CASES}
          progressByCase={progressByCase}
          previewIndex={previewIndex}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          onPreviewCase={(hovered, idx) => {
            if (hovered) {
              setPreviewCase(hovered);
            }
            setPreviewIndex(idx);
          }}
          onSelectCase={(caseId) => {
            const chosen = resolveCaseById(caseId);
            if (chosen) {
              setPreviewCase(chosen);
            }
            setScreen({ kind: 'brief', caseId });
          }}
          onGenerateCase={handleOpenGeneratedCase}
          onOpenManual={() => handleOpenManual('steps')}
        />
      ) : screen.kind === 'brief' ? (
        <CaseBrief
          caseData={activeCase}
          onBackToDesk={() => setScreen({ kind: 'desk' })}
          onEnterWorkspace={() => openWorkspaceSession(activeCase.id, false, 0)}
          onOpenManual={() => handleOpenManual('steps')}
        />
      ) : screen.kind === 'result' && activeResult ? (
        <ResultScreen
          key={activeCase.id}
          caseData={activeCase}
          result={activeResult}
          nextCase={nextCase}
          onInspectFaultMoment={() =>
            openWorkspaceSession(activeCase.id, true, activeCase.faultOnsetSec)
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
          postVerdictReview={postVerdictReview}
          dismissedGuidedWalkthrough={onboarding.dismissedGuidedWalkthrough}
          elapsedSec={elapsedSec}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          scanlinesEnabled={scanlinesEnabled}
          onToggleScanlines={() => setScanlinesEnabled((prev) => !prev)}
          sceneMode={workspaceSceneMode}
          onSceneModeChange={setWorkspaceSceneMode}
          activePanel={activePanel}
          onActivePanelChange={setActivePanel}
          isDrawerOpen={isDrawerOpen}
          onDrawerOpenChange={setIsDrawerOpen}
          selectedSubsystem={selectedSubsystem}
          hoveredSubsystem={hoveredSubsystem}
          inspectedSubsystems={inspectedSubsystems}
          onSelectSubsystem={handleSelectSubsystem}
          xrayMode={xrayMode}
          onXrayModeChange={setXrayMode}
          qualityMode={qualityMode}
          onQualityModeChange={setQualityMode}
          showGpsTrack={showGpsTrack}
          onShowGpsTrackChange={setShowGpsTrack}
          followDrone={followDrone}
          onFollowDroneChange={setFollowDrone}
          force2DOnly={force2DOnly}
          onForce2DOnlyChange={setForce2DOnly}
          show2DActive={show2DActive}
          onResetCamera={() => setResetCameraSeq((prev) => prev + 1)}
          currentTimeSec={currentTimeSec}
          isPlaying={isPlaying}
          speed={speed}
          onTogglePlay={togglePlay}
          onSeek={seek}
          onResetPlayback={resetPlayback}
          onSpeedChange={setSpeed}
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
