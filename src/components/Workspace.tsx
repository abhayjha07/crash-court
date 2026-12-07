import { type CSSProperties, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BatteryCharging,
  BookOpen,
  Box,
  Briefcase,
  Check,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  Fan,
  FileCheck2,
  FileText,
  FolderOpen,
  HelpCircle,
  Layers,
  Navigation,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Route,
  Sun,
  X,
} from 'lucide-react';
import { isProceduralCaseId } from '../domain/caseGenerator';
import { interpolateTelemetryFrame } from '../domain/replayMath';
import { EVIDENCE_PANELS, SUBSYSTEMS, getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type {
  CaseData,
  CauseId,
  ClueDefinition,
  ComponentId,
  EvidencePanelId,
} from '../domain/types';
import { PLAYBACK_SPEEDS, useFlightPlayback } from '../lib/useFlightPlayback';
import { CopyCaseLinkButton, SeedBadge } from './CopyCaseLinkButton';
import { EvidencePinboard } from './EvidencePinboard';
import { GuidedCoachNote } from './GuidedCoachNote';
import { VerdictModal } from './VerdictModal';
import { FlightPathPanel } from './panels/FlightPathPanel';
import { GpsImuPanel } from './panels/GpsImuPanel';
import { MessageLogPanel } from './panels/MessageLogPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { VibrationPanel } from './panels/VibrationPanel';
import {
  SceneContainer,
  type SceneQualityMode,
  type SceneViewMode,
} from './scene/SceneContainer';

interface WorkspaceProps {
  caseData: CaseData;
  pinnedClueIds: ReadonlySet<string>;
  postVerdictReview: boolean;
  initialTimeSec?: number;
  dismissedGuidedWalkthrough: boolean;
  onDismissGuidedWalkthrough: () => void;
  onOpenManual: (initialTab?: 'steps' | 'causes') => void;
  onTogglePin: (clueId: string) => void;
  onClearPins: () => void;
  onSubmitVerdict: (selectedCause: CauseId) => void;
  onViewReport?: () => void;
  onBackToDesk: () => void;
  onOpenBrief: () => void;
}

interface FlyingTagState {
  key: number;
  label: string;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
}

type FlyCssVars = CSSProperties & {
  '--fly-x': string;
  '--fly-y': string;
};

function SubsystemIcon({ id }: { id: ComponentId }) {
  switch (id) {
    case 'propellers':
      return <Fan className="h-3.5 w-3.5" />;
    case 'gps_module':
      return <Compass className="h-3.5 w-3.5" />;
    case 'flight_controller':
      return <Cpu className="h-3.5 w-3.5" />;
    case 'telemetry_radio':
      return <Radio className="h-3.5 w-3.5" />;
    case 'battery':
      return <BatteryCharging className="h-3.5 w-3.5" />;
  }
}

export function Workspace({
  caseData,
  pinnedClueIds,
  postVerdictReview,
  initialTimeSec = 0,
  dismissedGuidedWalkthrough,
  onDismissGuidedWalkthrough,
  onOpenManual,
  onTogglePin,
  onClearPins,
  onSubmitVerdict,
  onViewReport,
  onBackToDesk,
  onOpenBrief,
}: WorkspaceProps) {
  const maxDurationSec = caseData.flightDurationSec;

  const {
    currentTimeSec,
    setCurrentTimeSec,
    isPlaying,
    setIsPlaying,
    speed,
    setSpeed,
    seek,
    reset,
    togglePlay,
  } = useFlightPlayback({
    durationSec: maxDurationSec,
    initialTimeSec,
    enableSpaceShortcut: true,
  });

  const [activePanel, setActivePanel] = useState<EvidencePanelId>('flight_path');
  const [sceneMode, setSceneMode] = useState<SceneViewMode>(() =>
    postVerdictReview ? 'replay' : 'wreckage',
  );
  const [selectedSubsystem, setSelectedSubsystem] = useState<ComponentId | null>(null);
  const [hoveredSubsystem, setHoveredSubsystem] = useState<ComponentId | null>(null);
  const [inspectedSubsystems, setInspectedSubsystems] = useState<ReadonlySet<ComponentId>>(
    () => new Set<ComponentId>(),
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [showTrackerHelp, setShowTrackerHelp] = useState(false);

  const [xrayMode, setXrayMode] = useState(false);
  const [qualityMode, setQualityMode] = useState<SceneQualityMode>('high');
  const [showGpsTrack, setShowGpsTrack] = useState(true);
  const [followDrone, setFollowDrone] = useState(false);
  const [force2DOnly, setForce2DOnly] = useState(false);
  const [show2DActive, setShow2DActive] = useState(false);

  const [focusSeq, setFocusSeq] = useState(0);
  const [resetCameraSeq, setResetCameraSeq] = useState(0);
  const [isVerdictModalOpen, setIsVerdictModalOpen] = useState(false);

  const [flyingTag, setFlyingTag] = useState<FlyingTagState | null>(null);
  const [bagPulse, setBagPulse] = useState(false);
  const bagButtonRef = useRef<HTMLButtonElement | null>(null);
  const flySeqRef = useRef(0);

  const scrubberId = useId();

  // Reset UI view state cleanly if switching cases or entering post-verdict review
  useEffect(() => {
    setActivePanel('flight_path');
    setSceneMode(postVerdictReview ? 'replay' : 'wreckage');
    setSelectedSubsystem(null);
    setHoveredSubsystem(null);
    setInspectedSubsystems(new Set<ComponentId>());
    setIsDrawerOpen(false);
    setIsBagOpen(false);
    setIsPlaying(false);
    setCurrentTimeSec(Math.min(maxDurationSec, Math.max(0, initialTimeSec)));
    setFocusSeq(0);
    setResetCameraSeq(0);
    setIsVerdictModalOpen(false);
    setFlyingTag(null);
  }, [
    caseData.id,
    initialTimeSec,
    maxDurationSec,
    postVerdictReview,
    setCurrentTimeSec,
    setIsPlaying,
  ]);

  // Keyboard shortcuts 1–5 switch evidence panels & open paper drawer; B toggles bag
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
      if (document.querySelector('dialog[open]') !== null) {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === 'Escape') {
        if (isBagOpen) {
          setIsBagOpen(false);
        } else if (isDrawerOpen) {
          setIsDrawerOpen(false);
        }
        return;
      }
      const matched = EVIDENCE_PANELS.find((p) => p.shortcut === event.key);
      if (matched) {
        setActivePanel(matched.id);
        setIsDrawerOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBagOpen, isDrawerOpen]);

  const activeFrame = useMemo(
    () => interpolateTelemetryFrame(caseData.frames, currentTimeSec),
    [caseData.frames, currentTimeSec],
  );

  const pinnedClues = useMemo(
    () => caseData.clues.filter((clue) => pinnedClueIds.has(clue.id)),
    [caseData.clues, pinnedClueIds],
  );

  const cluesForActivePanel = useMemo(
    () => caseData.clues.filter((clue) => clue.panel === activePanel),
    [caseData.clues, activePanel],
  );

  const handleSelectSubsystem = useCallback(
    (subsystemId: ComponentId, defaultPanel?: EvidencePanelId) => {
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

  const handleJumpToClue = useCallback(
    (panel: EvidencePanelId, t?: number) => {
      setActivePanel(panel);
      setIsDrawerOpen(true);
      setIsBagOpen(false);
      if (t !== undefined) {
        seek(t);
      }
    },
    [seek],
  );

  const handlePinTrigger = useCallback(
    (clue: ClueDefinition, originRect?: DOMRect) => {
      if (pinnedClueIds.has(clue.id)) {
        return;
      }
      const bagRect = bagButtonRef.current?.getBoundingClientRect();
      if (!originRect || !bagRect) {
        setBagPulse(true);
        window.setTimeout(() => setBagPulse(false), 380);
        return;
      }
      const startX = originRect.left + originRect.width * 0.5;
      const startY = originRect.top + originRect.height * 0.5;
      const targetX = bagRect.left + bagRect.width * 0.5;
      const targetY = bagRect.top + bagRect.height * 0.5;
      flySeqRef.current += 1;
      const seq = flySeqRef.current;

      setFlyingTag({
        key: seq,
        label: clue.label,
        startX,
        startY,
        dx: targetX - startX,
        dy: targetY - startY,
      });

      window.setTimeout(() => {
        setFlyingTag((curr) => (curr && curr.key === seq ? null : curr));
        setBagPulse(true);
        window.setTimeout(() => setBagPulse(false), 360);
      }, 460);
    },
    [pinnedClueIds],
  );

  const activePanelMeta = getPanelMeta(activePanel);
  const onsetPct = maxDurationSec > 0 ? (caseData.faultOnsetSec / maxDurationSec) * 100 : 0;
  const isAtEnd = currentTimeSec >= maxDurationSec - 0.02;

  // Slide-up Film-Strip Scrubber shown ONLY in Replay mode or when paper drawer is open
  const showFilmStrip = sceneMode === 'replay' || isDrawerOpen;

  // 4-step workflow progression
  const currentWorkflowStep =
    pinnedClues.length > 0
      ? 4
      : isDrawerOpen
        ? 3
        : inspectedSubsystems.size > 0
          ? 2
          : 1;

  const focusedSubsystemMeta = selectedSubsystem
    ? getSubsystemMeta(selectedSubsystem)
    : hoveredSubsystem
      ? getSubsystemMeta(hoveredSubsystem)
      : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#1A1612] text-[#E8DCC2] select-none">
      {/* Full-Screen Golden-Hour 3D / Blueprint Crash Scene */}
      <div className="absolute inset-0 z-0">
        <SceneContainer
          caseData={caseData}
          sceneMode={sceneMode}
          onSceneModeChange={setSceneMode}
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
          onHoverSubsystemChange={setHoveredSubsystem}
          onWebGLStatusChange={({ show2D }) => setShow2DActive(show2D)}
          onSelectSubsystem={(id) => handleSelectSubsystem(id)}
          onJumpToTime={seek}
        />
      </div>

      {/* Floating Top Bar HUD */}
      <header className="pointer-events-none fixed inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2.5">
        {/* Top-Left Case Tag */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2]/95 px-2.5 py-1.5 text-[#2B2118] shadow-lg backdrop-blur-xs">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onBackToDesk}
              title="Return to Case Desk"
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-2 py-1 text-[11px] font-medium text-[#2B2118] hover:border-[#D9A441]"
            >
              <ArrowLeft className="h-3 w-3" />
              Desk
            </button>
            <button
              type="button"
              onClick={onOpenBrief}
              title="Open Case Briefing & Witness Statement"
              className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-2 py-1 text-[11px] font-medium text-[#2B2118] hover:border-[#D9A441]"
            >
              Brief
            </button>
          </div>

          <span className="h-4 w-px bg-[#C9B99B]" aria-hidden="true" />

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#2B2118]/30 bg-[#D9A441] px-2 py-0.5 font-stamp text-xs font-bold text-[#2B2118]">
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-1.5 rounded-full border border-[#2B2118] bg-[#2B2118]"
              />
              {caseData.code}
            </span>
            <h1 className="max-w-[180px] truncate font-sans text-xs font-semibold text-[#2B2118] sm:max-w-[260px] sm:text-[13px]">
              {caseData.title}
            </h1>
            {isProceduralCaseId(caseData.id) && (
              <div className="hidden items-center gap-1.5 sm:flex">
                <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
                <CopyCaseLinkButton
                  seed={caseData.seed}
                  difficulty={caseData.difficulty}
                  label="Link"
                  compact
                />
              </div>
            )}
          </div>
        </div>

        {/* Top-Center 4-Step Guided Tracker */}
        <div className="pointer-events-auto hidden flex-col items-center gap-1 xl:flex">
          <div className="flex items-center gap-1.5 rounded-[2px] border border-[#C9B99B]/45 bg-[#1A1612]/90 px-3 py-1.5 text-[11px] text-[#E8DCC2] shadow-lg backdrop-blur-xs">
            {[
              { step: 1, label: '1. Inspect Parts' },
              { step: 2, label: '2. Check Evidence' },
              { step: 3, label: '3. Pin Clues' },
              { step: 4, label: '4. Verdict' },
            ].map((item, idx) => {
              const isDone = item.step < currentWorkflowStep;
              const isActive = item.step === currentWorkflowStep;
              return (
                <div key={item.step} className="flex items-center gap-1.5">
                  {idx > 0 && <span className="text-[#6B5B4A]">→</span>}
                  <span
                    className={`rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] tracking-wide ${
                      isActive
                        ? 'border border-[#D9A441] bg-[#D9A441]/20 font-semibold text-[#D9A441]'
                        : isDone
                          ? 'text-[#89A885]'
                          : 'text-[#C9B99B]/70'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setShowTrackerHelp((prev) => !prev)}
              aria-label="Toggle workflow instructions"
              aria-expanded={showTrackerHelp}
              className="ml-1 rounded-[2px] border border-[#C9B99B]/35 p-0.5 text-[#C9B99B] hover:border-[#D9A441] hover:text-[#D9A441]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>
          </div>

          {showTrackerHelp && (
            <div className="rounded-[2px] border border-[#D9A441]/45 bg-[#1A1612]/95 px-3 py-1 font-sans text-[11px] text-[#E8DCC2] shadow-md">
              Click any pulsing orange subsystem on the drone to open its chart sheet, pin key
              anomalies to your Evidence Bag, then file your Verdict.
            </div>
          )}
        </div>

        {/* Top-Right Field Manual, Verdict Stamp & Post-Verdict Return */}
        <div className="pointer-events-auto flex items-center gap-2">
          {postVerdictReview && (
            <div className="hidden items-center gap-1.5 rounded-[2px] border border-[#D9A441]/60 bg-[#1A1612]/92 px-2.5 py-1 text-[11px] shadow-lg sm:flex">
              <span className="font-stamp text-[#D9A441]">POST-VERDICT</span>
              <button
                type="button"
                onClick={() => seek(caseData.faultOnsetSec)}
                className="rounded-[2px] border border-[#D9A441]/40 bg-[#2A2118] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#E8DCC2] hover:border-[#D9A441]"
              >
                Onset {caseData.faultOnsetSec.toFixed(1)}s
              </button>
              {onViewReport && (
                <button
                  type="button"
                  onClick={onViewReport}
                  className="inline-flex items-center gap-1 rounded-[2px] border border-[#4C6E8A] bg-[#4C6E8A]/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#E8DCC2] hover:bg-[#4C6E8A]/35"
                >
                  <FileText className="h-3 w-3" />
                  Report
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenManual('steps')}
            title="Open Pocket Field Manual & 4-Cause Cheat Sheet (Shortcut: H)"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#B5842A] bg-[#F3DFAD] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#2B2118] shadow-lg transition-colors hover:bg-[#D9A441]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#2B2118]" />
            <span className="hidden sm:inline">Field Manual</span>
            <span>(H)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsVerdictModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-[2px] border-2 border-[#B3261E] bg-[#E8DCC2] px-3 py-1.5 font-stamp text-xs font-bold tracking-wider text-[#B3261E] shadow-lg transition-colors hover:bg-[#F2E9D5]"
          >
            <FileCheck2 className="h-4 w-4" />
            <span>FILE VERDICT</span>
            <span className="rounded-[2px] bg-[#B3261E] px-1.5 py-0.2 font-mono text-[10px] tabular-nums text-[#F2E9D5]">
              {pinnedClues.length}
            </span>
          </button>
        </div>
      </header>

      {/* Top-Left Floating Stack: Case 01 Guided Coach Slip + Hover / Active Target Pill */}
      {(() => {
        const showGuidedCoach =
          caseData.code === 'CC-01' &&
          !dismissedGuidedWalkthrough &&
          !postVerdictReview;
        const showTargetPill = !isDrawerOpen && (Boolean(focusedSubsystemMeta) || sceneMode === 'replay');
        if (!showGuidedCoach && !showTargetPill) {
          return null;
        }
        return (
          <div className="pointer-events-none fixed top-[68px] left-3 z-20 flex flex-col items-start gap-2">
            {showGuidedCoach && (
              <GuidedCoachNote
                inspectedCount={inspectedSubsystems.size}
                isDrawerOpen={isDrawerOpen}
                pinnedCount={pinnedClues.length}
                onDismiss={onDismissGuidedWalkthrough}
              />
            )}

            {showTargetPill && (
              <div className="hidden rounded-[2px] border border-[#C9B99B]/35 bg-[#1A1612]/88 px-2.5 py-1 font-mono text-[11px] text-[#E8DCC2] backdrop-blur-xs sm:block">
                {sceneMode === 'replay' ? (
                  <span className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[#D9A441]">
                      <span className="h-2 w-2 rounded-full bg-[#D9A441]" />
                      True IMU
                    </span>
                    {showGpsTrack && (
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          postVerdictReview ? 'text-[#E4572E]' : 'text-[#89A8C4]'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            postVerdictReview ? 'bg-[#E4572E]' : 'bg-[#4C6E8A]'
                          }`}
                        />
                        GPS Track
                      </span>
                    )}
                  </span>
                ) : focusedSubsystemMeta ? (
                  <span>
                    Target: <span className="text-[#D9A441]">{focusedSubsystemMeta.name}</span> →{' '}
                    {getPanelMeta(focusedSubsystemMeta.defaultPanel).shortLabel}
                  </span>
                ) : null}
              </div>
            )}
          </div>
        );
      })()}

      {/* Right Sliding Aged-Paper Evidence Drawer (Starts Closed) */}
      <aside
        aria-label="Field Dossier Evidence Drawer"
        aria-hidden={!isDrawerOpen}
        className={`fixed top-16 right-3 bottom-14 z-30 flex w-[min(600px,calc(100vw-24px))] flex-col overflow-hidden rounded-[2px] transition-transform duration-300 ease-out paper-surface ${
          isDrawerOpen
            ? 'pointer-events-auto translate-x-0'
            : 'pointer-events-none translate-x-[108%]'
        }`}
      >
        {/* Top Tab Strip inside Aged Paper Drawer */}
        <div className="flex items-center justify-between gap-2 border-b border-[#C9B99B] bg-[#DFD1B4] px-3 pt-2">
          <div
            role="tablist"
            aria-label="Forensic Evidence Panels"
            className="paper-scroll flex flex-1 items-center gap-1 overflow-x-auto pb-0"
          >
            {EVIDENCE_PANELS.map((panel) => {
              const selected = activePanel === panel.id;
              return (
                <button
                  key={panel.id}
                  type="button"
                  role="tab"
                  id={`tab-${panel.id}`}
                  aria-selected={selected}
                  onClick={() => setActivePanel(panel.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-t-[2px] border border-b-0 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-[#C9B99B] bg-[#E8DCC2] text-[#2B2118]'
                      : 'border-transparent bg-transparent text-[#6B5B4A] hover:text-[#2B2118]'
                  }`}
                >
                  <kbd className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-1 font-mono text-[10px] text-[#6B5B4A]">
                    {panel.shortcut}
                  </kbd>
                  <span>{panel.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Close Evidence Drawer"
            className="mb-1.5 shrink-0 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-1 text-[#6B5B4A] hover:border-[#B3261E] hover:text-[#B3261E]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Panel Subheader */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8CBB0] bg-[#E8DCC2] px-4 py-2.5">
          <div>
            <h2 className="font-stamp text-sm tracking-wide text-[#2B2118]">
              {activePanelMeta.label}
            </h2>
            <p className="text-[11px] text-[#6B5B4A]">{activePanelMeta.description}</p>
          </div>
          {selectedSubsystem && (
            <span className="rounded-[2px] border border-[#C9B99B] bg-[#EFE5CE] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2B2118]">
              Part: {getSubsystemMeta(selectedSubsystem).shortName}
            </span>
          )}
        </div>

        {/* Scrollable Evidence Panel Content */}
        <div
          role="tabpanel"
          aria-labelledby={`tab-${activePanel}`}
          className="paper-scroll flex-1 overflow-y-auto bg-[#E8DCC2] p-4 select-text"
        >
          {activePanel === 'flight_path' && (
            <FlightPathPanel
              frames={caseData.frames}
              activeFrame={activeFrame}
              currentTimeSec={currentTimeSec}
              flightDurationSec={caseData.flightDurationSec}
              faultOnsetSec={caseData.faultOnsetSec}
              impactSec={caseData.impactSec}
              postVerdictReview={postVerdictReview}
              clues={cluesForActivePanel}
              pinnedClueIds={pinnedClueIds}
              onTogglePin={onTogglePin}
              onPinTrigger={handlePinTrigger}
              onJumpToTime={seek}
            />
          )}

          {activePanel === 'gps_imu' && (
            <GpsImuPanel
              frames={caseData.frames}
              activeFrame={activeFrame}
              currentTimeSec={currentTimeSec}
              faultOnsetSec={caseData.faultOnsetSec}
              impactSec={caseData.impactSec}
              postVerdictReview={postVerdictReview}
              clues={cluesForActivePanel}
              pinnedClueIds={pinnedClueIds}
              onTogglePin={onTogglePin}
              onPinTrigger={handlePinTrigger}
              onJumpToTime={seek}
            />
          )}

          {activePanel === 'message_log' && (
            <MessageLogPanel
              messages={caseData.messages}
              currentTimeSec={currentTimeSec}
              clues={cluesForActivePanel}
              pinnedClueIds={pinnedClueIds}
              onTogglePin={onTogglePin}
              onPinTrigger={handlePinTrigger}
              onJumpToTime={seek}
            />
          )}

          {activePanel === 'vibration' && (
            <VibrationPanel
              spectrum={caseData.vibrationSpectrum}
              activeFrame={activeFrame}
              currentTimeSec={currentTimeSec}
              faultOnsetSec={caseData.faultOnsetSec}
              impactSec={caseData.impactSec}
              postVerdictReview={postVerdictReview}
              clues={cluesForActivePanel}
              pinnedClueIds={pinnedClueIds}
              onTogglePin={onTogglePin}
              onPinTrigger={handlePinTrigger}
              onJumpToTime={seek}
            />
          )}

          {activePanel === 'timeline' && (
            <TimelinePanel
              events={caseData.events}
              currentTimeSec={currentTimeSec}
              faultOnsetSec={caseData.faultOnsetSec}
              impactSec={caseData.impactSec}
              postVerdictReview={postVerdictReview}
              clues={cluesForActivePanel}
              pinnedClueIds={pinnedClueIds}
              onTogglePin={onTogglePin}
              onPinTrigger={handlePinTrigger}
              onJumpToTime={seek}
            />
          )}
        </div>
      </aside>

      {/* Evidence Bag Overlay Drawer (Cork/Leather) */}
      {isBagOpen && (
        <div className="fixed bottom-16 left-3 z-40 h-[min(480px,calc(100vh-140px))] w-[min(390px,calc(100vw-24px))]">
          <EvidencePinboard
            pinnedClues={pinnedClues}
            onUnpin={onTogglePin}
            onClearAll={onClearPins}
            onJumpToClue={handleJumpToClue}
            onFileVerdict={() => {
              setIsBagOpen(false);
              setIsVerdictModalOpen(true);
            }}
            onClose={() => setIsBagOpen(false)}
          />
        </div>
      )}

      {/* Bottom Film-Strip Scrubber + Bottom Control Docks + Permanent Synthetic Stamp */}
      <div className="pointer-events-none fixed inset-x-3 bottom-1.5 z-20 flex flex-col gap-1.5">
        {/* Film-Strip Timeline Scrubber: strictly visible ONLY in Replay mode or open Drawer */}
        {showFilmStrip && (
          <div
            className={`pointer-events-auto film-strip-bar w-full rounded-[2px] px-3 py-1.5 shadow-xl transition-all ${
              isDrawerOpen
                ? 'lg:mr-[616px] lg:max-w-[calc(100vw-636px)]'
                : 'mx-auto max-w-2xl'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={
                    isPlaying
                      ? 'Pause flight playback'
                      : isAtEnd
                        ? 'Replay flight'
                        : 'Play flight playback'
                  }
                  title="Play / Pause (Shortcut: Space)"
                  className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-[#D9A441] bg-[#D9A441]/20 px-2 font-mono text-[11px] font-semibold text-[#D9A441] hover:bg-[#D9A441]/30"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{isPlaying ? 'PAUSE' : isAtEnd ? 'REPLAY' : 'PLAY'}</span>
                </button>
                <button
                  type="button"
                  onClick={reset}
                  aria-label="Reset scrubber to 0.0s"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[2px] border border-[#C9B99B]/35 bg-[#1A1612] text-[#C9B99B] hover:border-[#D9A441] hover:text-[#E8DCC2]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>

              <div className="flex min-w-[140px] flex-1 items-center gap-2">
                <label htmlFor={scrubberId} className="sr-only">
                  Flight time scrubber in seconds
                </label>
                <input
                  id={scrubberId}
                  type="range"
                  min={0}
                  max={maxDurationSec}
                  step={0.05}
                  value={currentTimeSec}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="flex items-center gap-1">
                {PLAYBACK_SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    aria-pressed={speed === s}
                    className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      speed === s
                        ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                        : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:text-[#E8DCC2]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <div className="font-mono text-xs tabular-nums text-[#E8DCC2]">
                <span className="font-semibold text-[#D9A441]">
                  {currentTimeSec.toFixed(1)}s
                </span>
                <span className="text-[#C9B99B]/75"> / {maxDurationSec.toFixed(1)}s</span>
              </div>
            </div>

            {postVerdictReview && (
              <div className="relative mt-1 h-1 w-full bg-[#2A2118]">
                <div
                  className="absolute top-0 h-1 w-1.5 -translate-x-1/2 bg-[#D9A441]"
                  style={{ left: `${onsetPct}%` }}
                  title={`Fault Onset: ${caseData.faultOnsetSec.toFixed(1)}s`}
                />
                <div
                  className="absolute top-0 right-0 h-1 w-1.5 bg-[#B3261E]"
                  title={`Impact: ${caseData.impactSec.toFixed(1)}s`}
                />
              </div>
            )}
          </div>
        )}

        {/* Bottom-Left Evidence & Subsystems Dock + Bottom-Right Compact Scene Controls */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          {/* Bottom-Left Dock */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              ref={bagButtonRef}
              type="button"
              onClick={() => setIsBagOpen((prev) => !prev)}
              aria-expanded={isBagOpen}
              className={`inline-flex items-center gap-2 rounded-[2px] border px-2.5 py-1.5 text-xs font-semibold shadow-lg transition-all ${
                isBagOpen
                  ? 'border-[#D9A441] bg-[#3A2E22] text-[#E8DCC2]'
                  : 'border-[#D9A441]/70 bg-[#2A2118]/95 text-[#E8DCC2] hover:border-[#D9A441]'
              } ${bagPulse ? 'scale-105 ring-2 ring-[#D9A441]' : ''}`}
            >
              <Briefcase className="h-3.5 w-3.5 text-[#D9A441]" />
              <span className="font-stamp text-[11px] tracking-wider">EVIDENCE BAG</span>
              <span className="rounded-[2px] bg-[#D9A441] px-1.5 py-0.2 font-mono text-[10px] font-bold tabular-nums text-[#2B2118]">
                {pinnedClues.length}
              </span>
            </button>

            <div
              role="group"
              aria-label="Drone Subsystem Quick-Dock"
              className="hidden flex-wrap items-center gap-1 rounded-[2px] border border-[#C9B99B]/35 bg-[#1A1612]/90 p-1 shadow-lg backdrop-blur-xs md:flex"
            >
              {SUBSYSTEMS.map((sub) => {
                const isSelected = selectedSubsystem === sub.id;
                const isInspected = inspectedSubsystems.has(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubsystem(sub.id, sub.defaultPanel)}
                    aria-pressed={isSelected}
                    title={`${sub.name} → ${getPanelMeta(sub.defaultPanel).shortLabel}`}
                    className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-1 text-[11px] font-medium transition-colors ${
                      isSelected
                        ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                        : isInspected
                          ? 'border-[#5E7F5A]/70 bg-[#5E7F5A]/15 text-[#E8DCC2] hover:border-[#D9A441]'
                          : 'border-[#C9B99B]/25 bg-[#231D17] text-[#E8DCC2]/90 hover:border-[#E4572E]'
                    }`}
                  >
                    {isInspected ? (
                      <Check className="h-3 w-3 text-[#7BA576]" aria-hidden="true" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 animate-pulse rounded-full bg-[#E4572E]"
                      />
                    )}
                    <SubsystemIcon id={sub.id} />
                    <span className="hidden lg:inline">{sub.shortName}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsDrawerOpen((prev) => !prev)}
              aria-expanded={isDrawerOpen}
              className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-[11px] font-medium shadow-lg backdrop-blur-xs transition-colors ${
                isDrawerOpen
                  ? 'border-[#2B2118] bg-[#E8DCC2] text-[#2B2118]'
                  : 'border-[#C9B99B]/45 bg-[#1A1612]/90 text-[#E8DCC2] hover:border-[#D9A441]'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5 text-[#D9A441]" />
              <span>{isDrawerOpen ? 'Hide Dossier' : 'Open Telemetry'}</span>
            </button>
          </div>

          {/* Bottom-Right Compact Scene Controls */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-[2px] border border-[#C9B99B]/35 bg-[#1A1612]/90 p-1 text-[11px] shadow-lg backdrop-blur-xs">
            <div
              role="group"
              aria-label="3D Viewport Mode"
              className="inline-flex rounded-[2px] border border-[#C9B99B]/30 bg-[#120F0C] p-0.5"
            >
              <button
                type="button"
                onClick={() => setSceneMode('wreckage')}
                aria-pressed={sceneMode === 'wreckage'}
                className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  sceneMode === 'wreckage'
                    ? 'bg-[#D9A441]/25 text-[#D9A441]'
                    : 'text-[#C9B99B] hover:text-[#E8DCC2]'
                }`}
              >
                <Box className="h-3 w-3" />
                Crash Site
              </button>
              <button
                type="button"
                onClick={() => setSceneMode('replay')}
                aria-pressed={sceneMode === 'replay'}
                className={`inline-flex items-center gap-1 rounded-[2px] px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  sceneMode === 'replay'
                    ? 'bg-[#D9A441]/25 text-[#D9A441]'
                    : 'text-[#C9B99B] hover:text-[#E8DCC2]'
                }`}
              >
                <Route className="h-3 w-3" />
                Reconstruct Flight
              </button>
            </div>

            {sceneMode === 'wreckage' ? (
              <button
                type="button"
                disabled={show2DActive}
                onClick={() => setXrayMode((prev) => !prev)}
                aria-pressed={xrayMode}
                title="Toggle X-Ray chassis cutaway (Shortcut: X)"
                className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium transition-colors ${
                  xrayMode && !show2DActive
                    ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                    : 'border-[#C9B99B]/30 bg-[#120F0C] text-[#C9B99B] hover:text-[#E8DCC2]'
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <Eye className="h-3 w-3" />
                X-Ray (X)
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowGpsTrack((prev) => !prev)}
                  aria-pressed={showGpsTrack}
                  className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
                    showGpsTrack
                      ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                      : 'border-[#C9B99B]/30 bg-[#120F0C] text-[#C9B99B] hover:text-[#E8DCC2]'
                  }`}
                >
                  <Navigation className="h-3 w-3" />
                  GPS Track
                </button>
                <button
                  type="button"
                  disabled={show2DActive}
                  onClick={() => setFollowDrone((prev) => !prev)}
                  aria-pressed={followDrone}
                  className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
                    followDrone && !show2DActive
                      ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                      : 'border-[#C9B99B]/30 bg-[#120F0C] text-[#C9B99B] hover:text-[#E8DCC2]'
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <Crosshair className="h-3 w-3" />
                  Follow
                </button>
              </>
            )}

            <button
              type="button"
              disabled={show2DActive}
              onClick={() => setQualityMode((prev) => (prev === 'high' ? 'low' : 'high'))}
              aria-pressed={qualityMode === 'high'}
              title="Toggle 3D shadow and DPR quality"
              className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
                qualityMode === 'high' && !show2DActive
                  ? 'border-[#D9A441]/55 bg-[#D9A441]/10 text-[#E8DCC2]'
                  : 'border-[#C9B99B]/30 bg-[#120F0C] text-[#C9B99B] hover:text-[#E8DCC2]'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <Sun className="h-3 w-3" />
              Shadows: {qualityMode === 'high' ? 'High' : 'Low'}
            </button>

            <button
              type="button"
              disabled={show2DActive}
              onClick={() => setResetCameraSeq((prev) => prev + 1)}
              title="Reset camera overview (Shortcut: R)"
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B]/30 bg-[#120F0C] px-2 py-1 text-[11px] font-medium text-[#C9B99B] hover:border-[#D9A441]/60 hover:text-[#E8DCC2] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3 w-3" />
              Reset (R)
            </button>

            <button
              type="button"
              onClick={() => setForce2DOnly((prev) => !prev)}
              aria-pressed={force2DOnly}
              className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
                force2DOnly
                  ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#D9A441]'
                  : 'border-[#C9B99B]/30 bg-[#120F0C] text-[#C9B99B] hover:border-[#D9A441]/60 hover:text-[#E8DCC2]'
              }`}
            >
              <Layers className="h-3 w-3" />
              {force2DOnly ? '3D View' : '2D Only'}
            </button>
          </div>
        </div>

        {/* Permanent Bottom-Center Synthetic Telemetry Chrome Stamp */}
        <div className="flex justify-center">
          <span className="rounded-[2px] border border-[#C9B99B]/20 bg-[#1A1612]/80 px-2.5 py-0.5 font-mono text-[10px] tracking-widest text-[#C9B99B]/75 uppercase">
            SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
          </span>
        </div>
      </div>

      {/* Flying Brass Tag Animation Element */}
      {flyingTag && (() => {
        const flyStyle: FlyCssVars = {
          left: `${flyingTag.startX}px`,
          top: `${flyingTag.startY}px`,
          '--fly-x': `${flyingTag.dx}px`,
          '--fly-y': `${flyingTag.dy}px`,
        };
        return (
          <div
            key={flyingTag.key}
            aria-hidden="true"
            className="brass-tag animate-fly-to-bag pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 shadow-xl"
            style={flyStyle}
          >
            <span>{flyingTag.label}</span>
          </div>
        );
      })()}

      {/* Verdict Submission Modal */}
      <VerdictModal
        isOpen={isVerdictModalOpen}
        caseData={caseData}
        pinnedClues={pinnedClues}
        onClose={() => setIsVerdictModalOpen(false)}
        onUnpinClue={onTogglePin}
        onOpenManual={() => onOpenManual('causes')}
        onSubmitVerdict={(selectedCause) => {
          setIsVerdictModalOpen(false);
          onSubmitVerdict(selectedCause);
        }}
      />
    </div>
  );
}
