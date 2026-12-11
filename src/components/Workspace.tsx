import { type CSSProperties, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Box,
  Briefcase,
  Crosshair,
  Eye,
  FileCheck2,
  FileText,
  FolderOpen,
  Layers,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Route,
  Sun,
  Volume2,
  VolumeX,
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
import { playSwitchClick } from '../lib/soundFx';
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from '../lib/useFlightPlayback';
import { CopyCaseLinkButton, SeedBadge } from './CopyCaseLinkButton';
import { EvidencePinboard } from './EvidencePinboard';
import { GuidedCoachNote } from './GuidedCoachNote';
import { SignalScopeCanvas } from './SignalScopeCanvas';
import { VerdictModal } from './VerdictModal';
import { FlightPathPanel } from './panels/FlightPathPanel';
import { GpsImuPanel } from './panels/GpsImuPanel';
import { MessageLogPanel } from './panels/MessageLogPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { VibrationPanel } from './panels/VibrationPanel';
import type { SceneQualityMode } from './scene/SceneContainer';

interface WorkspaceProps {
  caseData: CaseData;
  pinnedClueIds: ReadonlySet<string>;
  postVerdictReview: boolean;
  dismissedGuidedWalkthrough: boolean;
  elapsedSec: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  scanlinesEnabled: boolean;
  onToggleScanlines: () => void;
  sceneMode: 'wreckage' | 'replay';
  onSceneModeChange: (mode: 'wreckage' | 'replay') => void;
  activePanel: EvidencePanelId;
  onActivePanelChange: (panel: EvidencePanelId) => void;
  isDrawerOpen: boolean;
  onDrawerOpenChange: (open: boolean) => void;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  onSelectSubsystem: (id: ComponentId, defaultPanel?: EvidencePanelId) => void;
  xrayMode: boolean;
  onXrayModeChange: (val: boolean) => void;
  qualityMode: SceneQualityMode;
  onQualityModeChange: (val: SceneQualityMode) => void;
  showGpsTrack: boolean;
  onShowGpsTrackChange: (val: boolean) => void;
  followDrone: boolean;
  onFollowDroneChange: (val: boolean) => void;
  force2DOnly: boolean;
  onForce2DOnlyChange: (val: boolean) => void;
  show2DActive: boolean;
  onResetCamera: () => void;
  currentTimeSec: number;
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onResetPlayback: () => void;
  onSpeedChange: (s: PlaybackSpeed) => void;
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

export function Workspace({
  caseData,
  pinnedClueIds,
  postVerdictReview,
  dismissedGuidedWalkthrough,
  elapsedSec,
  audioEnabled,
  onToggleAudio,
  scanlinesEnabled,
  onToggleScanlines,
  sceneMode,
  onSceneModeChange,
  activePanel,
  onActivePanelChange,
  isDrawerOpen,
  onDrawerOpenChange,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  onSelectSubsystem,
  xrayMode,
  onXrayModeChange,
  qualityMode,
  onQualityModeChange,
  showGpsTrack,
  onShowGpsTrackChange,
  followDrone,
  onFollowDroneChange,
  force2DOnly,
  onForce2DOnlyChange,
  show2DActive,
  onResetCamera,
  currentTimeSec,
  isPlaying,
  speed,
  onTogglePlay,
  onSeek,
  onResetPlayback,
  onSpeedChange,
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
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isVerdictModalOpen, setIsVerdictModalOpen] = useState(false);

  const [flyingTag, setFlyingTag] = useState<FlyingTagState | null>(null);
  const [bagPulse, setBagPulse] = useState(false);
  const bagButtonRef = useRef<HTMLButtonElement | null>(null);
  const flySeqRef = useRef(0);
  const scrubberId = useId();

  // Keyboard shortcuts 1–5 switch panels & open drawer; Esc closes overlays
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
          onDrawerOpenChange(false);
        }
        return;
      }
      const matched = EVIDENCE_PANELS.find((p) => p.shortcut === event.key);
      if (matched) {
        playSwitchClick();
        onActivePanelChange(matched.id);
        onDrawerOpenChange(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isBagOpen, isDrawerOpen, onActivePanelChange, onDrawerOpenChange]);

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

  const handleJumpToClue = useCallback(
    (panel: EvidencePanelId, t?: number) => {
      onActivePanelChange(panel);
      onDrawerOpenChange(true);
      setIsBagOpen(false);
      if (t !== undefined) {
        onSeek(t);
      }
    },
    [onActivePanelChange, onDrawerOpenChange, onSeek],
  );

  const handlePinTrigger = useCallback(
    (clue: ClueDefinition, originRect?: DOMRect) => {
      if (pinnedClueIds.has(clue.id)) {
        return;
      }
      const bagRect = bagButtonRef.current?.getBoundingClientRect();
      if (!originRect || !bagRect) {
        setBagPulse(true);
        window.setTimeout(() => setBagPulse(false), 360);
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
        window.setTimeout(() => setBagPulse(false), 340);
      }, 420);
    },
    [pinnedClueIds],
  );

  const activePanelMeta = getPanelMeta(activePanel);
  const onsetPct = maxDurationSec > 0 ? (caseData.faultOnsetSec / maxDurationSec) * 100 : 0;
  const isAtEnd = currentTimeSec >= maxDurationSec - 0.02;
  const showFilmStrip = sceneMode === 'replay' || isDrawerOpen;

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

  const showGuidedCoach =
    caseData.code === 'CC-01' &&
    !dismissedGuidedWalkthrough &&
    !postVerdictReview;
  const showTargetPill =
    !isDrawerOpen && (Boolean(focusedSubsystemMeta) || sceneMode === 'replay');

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Unified Top Bar Strictly Below Recon Top Safe-Zone (y >= 40px) */}
      <header className="fixed inset-x-3 top-10 z-20 flex flex-wrap items-center justify-between gap-2">
        {/* Top-Left Compact Case Cluster */}
        <div className="pointer-events-auto hw-glass flex flex-wrap items-center gap-2 border px-2.5 py-1.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onBackToDesk();
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A6B0BC] hover:text-[#F2F0EA]"
          >
            <ArrowLeft className="h-3 w-3" />
            CASES
          </button>
          <span className="text-[#242930]" aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onOpenBrief();
            }}
            className="text-[11px] font-semibold text-[#A6B0BC] hover:text-[#F2F0EA]"
          >
            CASE BRIEF
          </button>
          <span className="h-3.5 w-px bg-[#242930]" aria-hidden="true" />
          <span className="font-bold text-[#FF4D1A]">{caseData.code}</span>
          <h1 className="max-w-[140px] truncate font-display text-xs font-semibold tracking-wide text-[#F2F0EA] uppercase sm:max-w-[190px]">
            {caseData.title.replace(/^Case\s*\d+\s*:\s*/i, '')}
          </h1>
          {isProceduralCaseId(caseData.id) && (
            <div className="hidden items-center gap-1.5 2xl:flex">
              <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
              <CopyCaseLinkButton
                seed={caseData.seed}
                difficulty={caseData.difficulty}
                label="LINK"
                compact
              />
            </div>
          )}
        </div>

        {/* Center 4-Step Workflow Progress */}
        <div className="pointer-events-none hidden items-center gap-1.5 font-mono text-[10px] tracking-wider uppercase xl:flex">
          {[
            { step: 1, label: '01 INSPECT' },
            { step: 2, label: '02 DATA' },
            { step: 3, label: '03 PIN' },
            { step: 4, label: '04 VERDICT' },
          ].map((item, idx) => {
            const isDone = item.step < currentWorkflowStep;
            const isActive = item.step === currentWorkflowStep;
            return (
              <div key={item.step} className="flex items-center gap-1.5">
                {idx > 0 && <span className="text-[#7A838E]/50">→</span>}
                <span
                  className={
                    isActive
                      ? 'font-bold text-[#FF4D1A]'
                      : isDone
                        ? 'text-[#3FB950]'
                        : 'text-[#7A838E]/70'
                  }
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Unified Single Top-Right Control Cluster (REC / AUDIO / FX + Manual + File Verdict) */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {postVerdictReview && (
            <div className="hw-glass hidden items-center gap-1.5 border px-2 py-1 font-mono text-[10px] lg:flex">
              <button
                type="button"
                onClick={() => {
                  playSwitchClick();
                  onSeek(caseData.faultOnsetSec);
                }}
                className="tabular-nums text-[#E2B753] hover:underline"
              >
                ONSET {caseData.faultOnsetSec.toFixed(1)}s
              </button>
              {onViewReport && (
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onViewReport();
                  }}
                  className="inline-flex items-center gap-1 border-l border-[#242930] pl-1.5 font-semibold text-[#F2F0EA] hover:text-[#FF4D1A]"
                >
                  <FileText className="h-3 w-3" />
                  REPORT
                </button>
              )}
            </div>
          )}

          {/* Unified REC / AUDIO / FX Pill */}
          <div className="hw-glass hidden items-center gap-1.5 border px-2 py-1 font-mono text-[10px] text-[#7A838E] md:flex">
            <span className="inline-flex items-center gap-1 text-[#F2F0EA]">
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse bg-[#FF4D1A]" />
              <span className="tabular-nums">00:{mins}:{secs}</span>
            </span>
            <span className="h-3 w-px bg-[#242930]" aria-hidden="true" />
            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              title="Toggle Web Audio synth FX"
              className={`inline-flex items-center gap-1 transition-colors ${
                audioEnabled ? 'text-[#E2B753]' : 'text-[#7A838E] hover:text-[#F2F0EA]'
              }`}
            >
              {audioEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              <span>{audioEnabled ? 'ON' : 'OFF'}</span>
            </button>
            <span className="h-3 w-px bg-[#242930]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onToggleScanlines();
              }}
              aria-pressed={scanlinesEnabled}
              title="Toggle optical scanline overlay"
              className={`transition-colors ${
                scanlinesEnabled ? 'text-[#F2F0EA]' : 'text-[#7A838E] hover:text-[#F2F0EA]'
              }`}
            >
              FX
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onOpenManual('steps');
            }}
            title="Open Pocket Field Manual & 4-Cause Guide (H)"
            className="hw-glass inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#F2F0EA] transition-colors hover:border-[#E2B753] hover:text-[#E2B753]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#E2B753]" />
            <span className="hidden sm:inline">MANUAL</span>
            <span>[H]</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              setIsVerdictModalOpen(true);
            }}
            className="inline-flex items-center gap-2 border border-[#FF4D1A] bg-[#FF4D1A] px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-[#0A0B0D] transition-colors hover:bg-[#ff6538]"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            <span>FILE VERDICT</span>
            <span className="bg-[#0A0B0D] px-1.5 py-0.2 tabular-nums text-[#F2F0EA]">
              {pinnedClues.length}
            </span>
          </button>
        </div>
      </header>

      {/* Top-Left Dedicated Slot Below Top Bar: GuidedCoachNote + Hover Target Pill */}
      {(showGuidedCoach || showTargetPill) && (
        <div className="pointer-events-none fixed top-[88px] left-3 z-20 flex flex-col items-start gap-2">
          {showGuidedCoach && (
            <GuidedCoachNote
              inspectedCount={inspectedSubsystems.size}
              isDrawerOpen={isDrawerOpen}
              pinnedCount={pinnedClues.length}
              onDismiss={onDismissGuidedWalkthrough}
            />
          )}

          {showTargetPill && (
            <div className="hw-glass hidden border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase sm:block">
              {sceneMode === 'replay' ? (
                <span className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#E2B753]">
                    <span className="h-1.5 w-1.5 bg-[#E2B753]" />
                    TRUE IMU
                  </span>
                  {showGpsTrack && (
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        postVerdictReview ? 'text-[#FF4D1A]' : 'text-[#6CA6D9]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 ${
                          postVerdictReview ? 'bg-[#FF4D1A]' : 'bg-[#6CA6D9]'
                        }`}
                      />
                      GPS TRACK
                    </span>
                  )}
                </span>
              ) : focusedSubsystemMeta ? (
                <span className="text-[#A6B0BC]">
                  TARGET <span className="text-[#E2B753]">{focusedSubsystemMeta.shortName}</span> →{' '}
                  <span className="text-[#F2F0EA]">
                    {getPanelMeta(focusedSubsystemMeta.defaultPanel).shortLabel}
                  </span>
                </span>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* Right Sliding Hardware Telemetry Drawer (w-[490px], crisp spacing, sits cleanly above z-10 scanlines) */}
      <aside
        aria-label="Black-Box Telemetry Drawer"
        aria-hidden={!isDrawerOpen}
        className={`fixed top-[88px] right-3 bottom-3 z-30 flex w-[490px] max-w-[92vw] flex-col overflow-hidden border border-[#242930] bg-[#0D0F12]/95 shadow-2xl backdrop-blur-md transition-transform duration-250 ease-out ${
          isDrawerOpen
            ? 'pointer-events-auto translate-x-0'
            : 'pointer-events-none translate-x-[108%]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#242930] bg-[#0A0B0D] px-4 pt-2.5">
          <div
            role="tablist"
            aria-label="Forensic Evidence Panels"
            className="hw-scroll flex flex-1 items-center gap-1 overflow-x-auto pb-0"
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
                  onClick={() => {
                    playSwitchClick();
                    onActivePanelChange(panel.id);
                  }}
                  className={`flex shrink-0 items-center gap-1.5 border border-b-0 px-2.5 py-2 font-mono text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-[#242930] bg-[#0D0F12] text-[#FF4D1A]'
                      : 'border-transparent bg-transparent text-[#A6B0BC] hover:text-[#F2F0EA]'
                  }`}
                >
                  <span className="text-[10px] opacity-75">[{panel.shortcut}]</span>
                  <span>{panel.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onDrawerOpenChange(false);
            }}
            aria-label="Close Telemetry Drawer"
            className="mb-2 shrink-0 border border-[#242930] bg-[#0D0F12] p-1 text-[#A6B0BC] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242930] bg-[#0D0F12] px-5 py-3">
          <div>
            <h2 className="font-display text-sm font-bold tracking-wide text-[#F2F0EA] uppercase">
              {activePanelMeta.label}
            </h2>
            <p className="mt-0.5 text-xs text-[#A6B0BC]">{activePanelMeta.description}</p>
          </div>
          {selectedSubsystem && (
            <span className="border border-[#242930] bg-[#0A0B0D] px-2 py-0.5 font-mono text-[10px] font-medium text-[#E2B753]">
              PART: {getSubsystemMeta(selectedSubsystem).shortName}
            </span>
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby={`tab-${activePanel}`}
          className="hw-scroll flex-1 overflow-y-auto px-5 py-4 select-text"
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
              onJumpToTime={onSeek}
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
              onJumpToTime={onSeek}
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
              onJumpToTime={onSeek}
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
              onJumpToTime={onSeek}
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
              onJumpToTime={onSeek}
            />
          )}
        </div>
      </aside>

      {/* Evidence Bag Overlay Drawer */}
      {isBagOpen && (
        <div className="pointer-events-auto fixed bottom-16 left-3 z-40 h-[min(460px,calc(100vh-140px))] w-[min(390px,calc(100vw-24px))]">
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

      {/* Drawer-Aware Bottom Zone: Constrained Left of Open Drawer on Desktop (md:right-[514px]) */}
      <div
        className={`pointer-events-none fixed bottom-2 left-3 z-20 flex flex-col gap-2 transition-all duration-250 ${
          isDrawerOpen ? 'right-3 md:right-[514px]' : 'right-3'
        }`}
      >
        {/* Live Signal Oscilloscope Floating Cleanly Above Controls When Drawer Open */}
        {isDrawerOpen && (
          <div className="hidden xl:block">
            <SignalScopeCanvas
              vibrationRmsG={activeFrame.vibrationRmsG}
              residualM={activeFrame.gpsImuResidualM}
              active={true}
            />
          </div>
        )}

        {/* Film-Strip Timeline Scrubber */}
        {showFilmStrip && (
          <div className="pointer-events-auto film-strip-bar mx-auto w-full max-w-2xl border border-[#242930] px-3 py-1.5 shadow-xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onTogglePlay();
                  }}
                  aria-label={
                    isPlaying
                      ? 'Pause flight playback'
                      : isAtEnd
                        ? 'Replay flight'
                        : 'Play flight playback'
                  }
                  title="Play / Pause (Space)"
                  className="inline-flex h-7 items-center gap-1 border border-[#FF4D1A]/75 bg-[#FF4D1A]/15 px-2 font-mono text-[11px] font-semibold text-[#FF4D1A] hover:bg-[#FF4D1A]/25"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{isPlaying ? 'PAUSE' : isAtEnd ? 'REPLAY' : 'PLAY'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onResetPlayback();
                  }}
                  aria-label="Reset scrubber to 0.0s"
                  className="inline-flex h-7 w-7 items-center justify-center border border-[#242930] bg-[#0A0B0D] text-[#A6B0BC] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>

              <div className="flex min-w-[120px] flex-1 items-center gap-2">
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
                  onChange={(e) => onSeek(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="flex items-center gap-1">
                {PLAYBACK_SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      playSwitchClick();
                      onSpeedChange(s);
                    }}
                    aria-pressed={speed === s}
                    className={`border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      speed === s
                        ? 'border-[#FF4D1A] bg-[#FF4D1A]/20 text-[#FF4D1A]'
                        : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC] hover:text-[#F2F0EA]'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <div className="font-mono text-xs tabular-nums text-[#F2F0EA]">
                <span className="font-semibold text-[#E2B753]">
                  {currentTimeSec.toFixed(1)}s
                </span>
                <span className="text-[#7A838E]"> / {maxDurationSec.toFixed(1)}s</span>
              </div>
            </div>

            {postVerdictReview && (
              <div className="relative mt-1 h-1 w-full bg-[#1C2128]">
                <div
                  className="absolute top-0 h-1 w-1.5 -translate-x-1/2 bg-[#E2B753]"
                  style={{ left: `${onsetPct}%` }}
                  title={`Fault Onset: ${caseData.faultOnsetSec.toFixed(1)}s`}
                />
                <div
                  className="absolute top-0 right-0 h-1 w-1.5 bg-[#EF4444]"
                  title={`Impact: ${caseData.impactSec.toFixed(1)}s`}
                />
              </div>
            )}
          </div>
        )}

        {/* Bottom Dock Row: Left Bag + 1-5 Hardware Buttons | Right Compact Scene Controls */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-end gap-1.5">
            {!isDrawerOpen && (
              <div className="hidden xl:block">
                <SignalScopeCanvas
                  vibrationRmsG={activeFrame.vibrationRmsG}
                  residualM={activeFrame.gpsImuResidualM}
                  active={true}
                />
              </div>
            )}

            <button
              ref={bagButtonRef}
              type="button"
              onClick={() => {
                playSwitchClick();
                setIsBagOpen((prev) => !prev);
              }}
              aria-expanded={isBagOpen}
              className={`hw-glass inline-flex items-center gap-2 border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-all ${
                isBagOpen
                  ? 'border-[#E2B753] text-[#E2B753]'
                  : 'text-[#F2F0EA] hover:border-[#E2B753]'
              } ${bagPulse ? 'ring-2 ring-[#FF4D1A]' : ''}`}
            >
              <Briefcase className="h-3.5 w-3.5 text-[#E2B753]" />
              <span>BAG</span>
              <span className="bg-[#E2B753] px-1.5 py-0.2 text-[10px] font-bold tabular-nums text-[#0A0B0D]">
                {pinnedClues.length}
              </span>
            </button>

            <div
              role="group"
              aria-label="Drone Hardware Subsystems"
              className="hw-glass hidden items-center gap-1 border p-1 font-mono md:flex"
            >
              {SUBSYSTEMS.map((sub, idx) => {
                const isSelected = selectedSubsystem === sub.id;
                const isInspected = inspectedSubsystems.has(sub.id);
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => onSelectSubsystem(sub.id, sub.defaultPanel)}
                    aria-pressed={isSelected}
                    title={`${sub.name} → ${getPanelMeta(sub.defaultPanel).shortLabel}`}
                    className={`inline-flex items-center gap-1 border px-2 py-1 text-[10px] font-medium transition-colors ${
                      isSelected
                        ? 'border-[#E2B753] bg-[#E2B753]/15 text-[#E2B753]'
                        : isInspected
                          ? 'border-[#3FB950]/50 bg-[#3FB950]/10 text-[#F2F0EA]'
                          : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC] hover:border-[#FF4D1A] hover:text-[#F2F0EA]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 ${
                        isInspected
                          ? 'bg-[#3FB950]'
                          : 'animate-pulse bg-[#FF4D1A]'
                      }`}
                    />
                    <span>{idx + 1}</span>
                    {!isDrawerOpen && (
                      <span className="hidden lg:inline">{sub.shortName}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onDrawerOpenChange(!isDrawerOpen);
              }}
              aria-expanded={isDrawerOpen}
              className={`hw-glass inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                isDrawerOpen
                  ? 'border-[#FF4D1A] bg-[#FF4D1A]/15 text-[#FF4D1A]'
                  : 'text-[#F2F0EA] hover:border-[#FF4D1A]'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>{isDrawerOpen ? 'HIDE TELEMETRY' : 'TELEMETRY'}</span>
            </button>
          </div>

          <div className="pointer-events-auto hw-glass flex flex-wrap items-center gap-1 border p-1 font-mono text-[10px]">
            <div
              role="group"
              aria-label="3D Viewport Mode"
              className="inline-flex border border-[#242930] bg-[#0A0B0D] p-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  playSwitchClick();
                  onSceneModeChange('wreckage');
                }}
                aria-pressed={sceneMode === 'wreckage'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 font-semibold transition-colors ${
                  sceneMode === 'wreckage'
                    ? 'bg-[#FF4D1A]/20 text-[#FF4D1A]'
                    : 'text-[#A6B0BC] hover:text-[#F2F0EA]'
                }`}
              >
                <Box className="h-3 w-3" />
                WRECK
              </button>
              <button
                type="button"
                onClick={() => {
                  playSwitchClick();
                  onSceneModeChange('replay');
                }}
                aria-pressed={sceneMode === 'replay'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 font-semibold transition-colors ${
                  sceneMode === 'replay'
                    ? 'bg-[#FF4D1A]/20 text-[#FF4D1A]'
                    : 'text-[#A6B0BC] hover:text-[#F2F0EA]'
                }`}
              >
                <Route className="h-3 w-3" />
                REPLAY
              </button>
            </div>

            {sceneMode === 'wreckage' ? (
              <button
                type="button"
                disabled={show2DActive}
                onClick={() => {
                  playSwitchClick();
                  onXrayModeChange(!xrayMode);
                }}
                aria-pressed={xrayMode}
                title="Toggle X-Ray cutaway (X)"
                className={`inline-flex items-center gap-1 border px-2 py-1 font-medium transition-colors ${
                  xrayMode && !show2DActive
                    ? 'border-[#E2B753] bg-[#E2B753]/20 text-[#E2B753]'
                    : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC] hover:text-[#F2F0EA]'
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <Eye className="h-3 w-3" />
                X-RAY
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onShowGpsTrackChange(!showGpsTrack);
                  }}
                  aria-pressed={showGpsTrack}
                  className={`inline-flex items-center gap-1 border px-2 py-1 font-medium ${
                    showGpsTrack
                      ? 'border-[#6CA6D9] bg-[#6CA6D9]/20 text-[#F2F0EA]'
                      : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC]'
                  }`}
                >
                  <Navigation className="h-3 w-3" />
                  GPS
                </button>
                <button
                  type="button"
                  disabled={show2DActive}
                  onClick={() => {
                    playSwitchClick();
                    onFollowDroneChange(!followDrone);
                  }}
                  aria-pressed={followDrone}
                  className={`inline-flex items-center gap-1 border px-2 py-1 font-medium ${
                    followDrone && !show2DActive
                      ? 'border-[#E2B753] bg-[#E2B753]/20 text-[#E2B753]'
                      : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC]'
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <Crosshair className="h-3 w-3" />
                  FOLLOW
                </button>
              </>
            )}

            <button
              type="button"
              disabled={show2DActive}
              onClick={() => {
                playSwitchClick();
                onQualityModeChange(qualityMode === 'high' ? 'low' : 'high');
              }}
              aria-pressed={qualityMode === 'high'}
              className={`inline-flex items-center gap-1 border px-2 py-1 font-medium ${
                qualityMode === 'high' && !show2DActive
                  ? 'border-[#242930] bg-[#14171C] text-[#F2F0EA]'
                  : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC]'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <Sun className="h-3 w-3" />
              {qualityMode === 'high' ? 'HIGH' : 'LOW'}
            </button>

            <button
              type="button"
              disabled={show2DActive}
              onClick={() => {
                playSwitchClick();
                onResetCamera();
              }}
              title="Reset camera overview (R)"
              className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D] px-2 py-1 font-medium text-[#A6B0BC] hover:border-[#F2F0EA] hover:text-[#F2F0EA] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <RotateCcw className="h-3 w-3" />
              RESET
            </button>

            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onForce2DOnlyChange(!force2DOnly);
              }}
              aria-pressed={force2DOnly}
              className={`inline-flex items-center gap-1 border px-2 py-1 font-medium ${
                force2DOnly
                  ? 'border-[#FF4D1A] bg-[#FF4D1A]/20 text-[#FF4D1A]'
                  : 'border-[#242930] bg-[#0A0B0D] text-[#A6B0BC] hover:text-[#F2F0EA]'
              }`}
            >
              <Layers className="h-3 w-3" />
              {force2DOnly ? '3D' : '2D'}
            </button>
          </div>
        </div>

        {/* Bottom-Center Micro-Stamp Centered Within Open Viewport Area */}
        <div className="flex justify-center">
          <span className="border border-[#242930] bg-[#0D0F12]/80 px-2.5 py-0.5 font-mono text-[9px] tracking-widest text-[#7A838E] uppercase">
            SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
          </span>
        </div>
      </div>

      {/* Flying Pin Indicator */}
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
            className="animate-fly-to-bag pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 border border-[#FF4D1A] bg-[#0D0F12]/95 px-2 py-1 font-mono text-[10px] font-semibold text-[#FF4D1A] shadow-xl"
            style={flyStyle}
          >
            + {flyingTag.label}
          </div>
        );
      })()}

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
