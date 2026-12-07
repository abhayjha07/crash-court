import { useEffect, useId, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BatteryCharging,
  CheckCircle2,
  Compass,
  Cpu,
  Fan,
  FileCheck2,
  FileText,
  Pause,
  Play,
  Radio,
  RotateCcw,
} from 'lucide-react';
import { isProceduralCaseId } from '../domain/caseGenerator';
import { interpolateTelemetryFrame } from '../domain/replayMath';
import { EVIDENCE_PANELS, SUBSYSTEMS, getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, CauseId, ComponentId, EvidencePanelId } from '../domain/types';
import { PLAYBACK_SPEEDS, useFlightPlayback } from '../lib/useFlightPlayback';
import { CopyCaseLinkButton, SeedBadge } from './CopyCaseLinkButton';
import { EvidencePinboard } from './EvidencePinboard';
import { VerdictModal } from './VerdictModal';
import { FlightPathPanel } from './panels/FlightPathPanel';
import { GpsImuPanel } from './panels/GpsImuPanel';
import { MessageLogPanel } from './panels/MessageLogPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { VibrationPanel } from './panels/VibrationPanel';
import { SceneContainer, type SceneViewMode } from './scene/SceneContainer';

interface WorkspaceProps {
  caseData: CaseData;
  pinnedClueIds: ReadonlySet<string>;
  postVerdictReview: boolean;
  initialTimeSec?: number;
  onTogglePin: (clueId: string) => void;
  onClearPins: () => void;
  onSubmitVerdict: (selectedCause: CauseId) => void;
  onViewReport?: () => void;
  onBackToDesk: () => void;
  onOpenBrief: () => void;
}

function SubsystemIcon({ id }: { id: ComponentId }) {
  switch (id) {
    case 'propellers':
      return <Fan className="h-4 w-4" />;
    case 'gps_module':
      return <Compass className="h-4 w-4" />;
    case 'flight_controller':
      return <Cpu className="h-4 w-4" />;
    case 'telemetry_radio':
      return <Radio className="h-4 w-4" />;
    case 'battery':
      return <BatteryCharging className="h-4 w-4" />;
  }
}

export function Workspace({
  caseData,
  pinnedClueIds,
  postVerdictReview,
  initialTimeSec = 0,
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
  const [selectedSubsystem, setSelectedSubsystem] = useState<ComponentId>('flight_controller');
  const [inspectedSubsystems, setInspectedSubsystems] = useState<ReadonlySet<ComponentId>>(
    () => new Set<ComponentId>(['flight_controller']),
  );
  const [focusSeq, setFocusSeq] = useState(0);
  const [isVerdictModalOpen, setIsVerdictModalOpen] = useState(false);

  const scrubberId = useId();

  // Reset UI view state cleanly if switching cases or entering review focus
  useEffect(() => {
    setActivePanel('flight_path');
    setSceneMode(postVerdictReview ? 'replay' : 'wreckage');
    setSelectedSubsystem('flight_controller');
    setInspectedSubsystems(new Set<ComponentId>(['flight_controller']));
    setIsPlaying(false);
    setCurrentTimeSec(Math.min(maxDurationSec, Math.max(0, initialTimeSec)));
    setFocusSeq(0);
    setIsVerdictModalOpen(false);
  }, [caseData.id, initialTimeSec, maxDurationSec, postVerdictReview, setCurrentTimeSec, setIsPlaying]);

  // Keyboard shortcuts 1–5 to switch evidence panels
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
      const matched = EVIDENCE_PANELS.find((p) => p.shortcut === event.key);
      if (matched) {
        setActivePanel(matched.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  const handleSelectSubsystem = (subsystemId: ComponentId, defaultPanel?: EvidencePanelId) => {
    const targetPanel = defaultPanel ?? getSubsystemMeta(subsystemId).defaultPanel;
    setSelectedSubsystem(subsystemId);
    setActivePanel(targetPanel);
    setFocusSeq((prev) => prev + 1);
    setInspectedSubsystems((prev) => {
      if (prev.has(subsystemId)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(subsystemId);
      return next;
    });
  };

  const handleJumpToClue = (panel: EvidencePanelId, t?: number) => {
    setActivePanel(panel);
    if (t !== undefined) {
      seek(t);
    }
  };

  const activePanelMeta = getPanelMeta(activePanel);
  const onsetPct = maxDurationSec > 0 ? (caseData.faultOnsetSec / maxDurationSec) * 100 : 0;
  const isAtEnd = currentTimeSec >= maxDurationSec - 0.02;

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 px-4 py-4 sm:px-6">
      {/* Post-Verdict Review Mode Banner (Strictly hidden before verdict submission) */}
      {postVerdictReview && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-2.5"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded border border-[#F59E0B]/50 bg-[#0B0F14] px-2 py-0.5 font-mono font-semibold text-[#F59E0B]">
              POST-VERDICT REVIEW MODE
            </span>
            <span className="text-[#E5E7EB]">
              Fault onset (
              <span className="font-mono tabular-nums text-[#F59E0B]">
                {caseData.faultOnsetSec.toFixed(1)}s
              </span>
              ) and impact (
              <span className="font-mono tabular-nums text-[#EF4444]">
                {caseData.impactSec.toFixed(1)}s
              </span>
              ) markers are unlocked on charts and 3D replay.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => seek(caseData.faultOnsetSec)}
              className="rounded border border-[#F59E0B]/50 bg-[#0B0F14] px-2.5 py-1 font-mono text-xs text-[#F59E0B] hover:bg-[#F59E0B]/20"
            >
              Jump to Onset ({caseData.faultOnsetSec.toFixed(1)}s)
            </button>
            {onViewReport && (
              <button
                type="button"
                onClick={onViewReport}
                className="inline-flex items-center gap-1.5 rounded border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-3 py-1 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/30"
              >
                <FileText className="h-3.5 w-3.5" />
                View Report
              </button>
            )}
          </div>
        </div>
      )}

      {/* Workspace Top Bar */}
      <section
        aria-label="Investigation controls"
        className="flex flex-col gap-3 rounded-lg border border-[#1F2937] bg-[#11161D] p-3.5 xl:flex-row xl:items-center xl:justify-between"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBackToDesk}
            className="inline-flex items-center gap-1.5 rounded border border-[#1F2937] bg-[#0B0F14] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Case Desk
          </button>
          <button
            type="button"
            onClick={onOpenBrief}
            className="rounded border border-[#1F2937] bg-[#0B0F14] px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]"
          >
            Brief
          </button>
          <div className="flex flex-wrap items-center gap-2 pl-1">
            <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
              {caseData.code}
            </span>
            <h1 className="text-sm font-semibold text-[#E5E7EB] sm:text-base">
              {caseData.title}
            </h1>
            {isProceduralCaseId(caseData.id) && (
              <>
                <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
                <CopyCaseLinkButton
                  seed={caseData.seed}
                  difficulty={caseData.difficulty}
                  label="Copy Case Link"
                  compact
                />
              </>
            )}
          </div>
        </div>

        {/* Synced 60fps Flight Time Scrubber */}
        <div className="flex flex-1 flex-col gap-1.5 rounded-md border border-[#1F2937] bg-[#0B0F14] px-3 py-2 xl:max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause flight playback' : isAtEnd ? 'Replay flight' : 'Play flight playback'}
                title="Play / Pause (Shortcut: Space)"
                className="inline-flex h-7 items-center gap-1 rounded border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2 text-xs font-medium text-[#38BDF8] hover:bg-[#38BDF8]/25"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {isPlaying ? 'Pause' : isAtEnd ? 'Replay' : 'Play'}
                </span>
              </button>
              <button
                type="button"
                onClick={reset}
                aria-label="Reset scrubber to 0.0s"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#1F2937] bg-[#11161D] text-[#94A3B8] hover:text-[#E5E7EB]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex min-w-[140px] flex-1 items-center gap-2.5">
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
                  className={`rounded border px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                    speed === s
                      ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
                      : 'border-[#1F2937] bg-[#11161D] text-[#94A3B8] hover:text-[#E5E7EB]'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <div className="font-mono text-xs tabular-nums text-[#E5E7EB]">
              <span className="text-[#38BDF8]">{currentTimeSec.toFixed(1)}s</span>
              <span className="text-[#94A3B8]"> / {maxDurationSec.toFixed(1)}s</span>
            </div>
          </div>

          {postVerdictReview && (
            <div className="relative h-1.5 w-full rounded bg-[#11161D]">
              <div
                className="absolute top-0 h-1.5 w-1 -translate-x-1/2 rounded-full bg-[#F59E0B]"
                style={{ left: `${onsetPct}%` }}
                title={`Fault Onset: ${caseData.faultOnsetSec.toFixed(1)}s`}
              />
              <div
                className="absolute top-0 right-0 h-1.5 w-1 rounded-full bg-[#EF4444]"
                title={`Impact: ${caseData.impactSec.toFixed(1)}s`}
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsVerdictModalOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-3.5 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/30"
        >
          <FileCheck2 className="h-4 w-4" />
          <span className="font-mono tabular-nums">
            File Verdict ({pinnedClues.length} {pinnedClues.length === 1 ? 'clue' : 'clues'} pinned)
          </span>
        </button>
      </section>

      {/* 3-Column Forensic Workbench */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Column: Drone Subsystems */}
        <aside aria-label="Drone Subsystems" className="space-y-4 lg:col-span-3">
          <div className="rounded-lg border border-[#1F2937] bg-[#11161D]">
            <div className="flex items-center justify-between border-b border-[#1F2937] px-3.5 py-3">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#38BDF8]" />
                <h2 className="text-xs font-semibold tracking-wider text-[#E5E7EB] uppercase">
                  Drone Subsystems
                </h2>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                {inspectedSubsystems.size}/{SUBSYSTEMS.length}
              </span>
            </div>

            <div className="space-y-2 p-3">
              {SUBSYSTEMS.map((sub) => {
                const isSelected = selectedSubsystem === sub.id;
                const isInspected = inspectedSubsystems.has(sub.id);
                const mappedPanel = getPanelMeta(sub.defaultPanel);
                const pinnedCount = pinnedClues.filter((c) => c.subsystem === sub.id).length;

                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectSubsystem(sub.id, sub.defaultPanel)}
                    aria-pressed={isSelected}
                    className={`w-full rounded-md border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                        : 'border-[#1F2937] bg-[#0B0F14] hover:border-[#38BDF8]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={isSelected ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}>
                          <SubsystemIcon id={sub.id} />
                        </span>
                        <span className="text-xs font-semibold text-[#E5E7EB]">{sub.name}</span>
                      </div>
                      {isInspected && (
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                          aria-label="Inspected"
                        />
                      )}
                    </div>

                    <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                      {sub.roleSummary}
                    </p>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5 text-[10px] text-[#38BDF8]">
                        Panel: {mappedPanel.shortLabel}
                      </span>
                      {pinnedCount > 0 && (
                        <span className="font-mono text-[10px] tabular-nums text-[#38BDF8]">
                          {pinnedCount} pinned
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Center Column: Live 3D Crash & Flight Replay Viewport + 5 Interactive Evidence Panels */}
        <main className="space-y-4 lg:col-span-6">
          <SceneContainer
            caseData={caseData}
            sceneMode={sceneMode}
            onSceneModeChange={setSceneMode}
            currentTimeSec={currentTimeSec}
            showVerdictMarkers={postVerdictReview}
            selectedSubsystem={selectedSubsystem}
            inspectedSubsystems={inspectedSubsystems}
            focusSeq={focusSeq}
            focusFromExternal={true}
            onSelectSubsystem={(id) => handleSelectSubsystem(id)}
            onJumpToTime={seek}
          />

          <div className="rounded-lg border border-[#1F2937] bg-[#11161D]">
            {/* Accessible Tablist */}
            <div
              role="tablist"
              aria-label="Forensic Evidence Panels"
              className="forensic-scroll flex overflow-x-auto border-b border-[#1F2937] px-2 pt-1"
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
                    className={`relative flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      selected
                        ? 'text-[#38BDF8] after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-[#38BDF8]'
                        : 'text-[#94A3B8] hover:text-[#E5E7EB]'
                    }`}
                  >
                    <kbd className="rounded border border-[#1F2937] bg-[#0B0F14] px-1 py-0.2 font-mono text-[10px] text-[#94A3B8]">
                      {panel.shortcut}
                    </kbd>
                    <span>{panel.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              aria-labelledby={`tab-${activePanel}`}
              className="p-4"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#E5E7EB]">{activePanelMeta.label}</h2>
                  <p className="text-xs text-[#94A3B8]">{activePanelMeta.description}</p>
                </div>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  Keys <kbd className="rounded border border-[#1F2937] px-1">1</kbd>–
                  <kbd className="rounded border border-[#1F2937] px-1">5</kbd> ·{' '}
                  <kbd className="rounded border border-[#1F2937] px-1">Space</kbd> Play
                </span>
              </div>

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
                  onJumpToTime={seek}
                />
              )}
            </div>
          </div>
        </main>

        {/* Right Column: Evidence Pinboard */}
        <div className="lg:col-span-3">
          <EvidencePinboard
            pinnedClues={pinnedClues}
            onUnpin={onTogglePin}
            onClearAll={onClearPins}
            onJumpToClue={handleJumpToClue}
          />
        </div>
      </div>

      {/* Verdict Submission Modal */}
      <VerdictModal
        isOpen={isVerdictModalOpen}
        caseData={caseData}
        pinnedClues={pinnedClues}
        onClose={() => setIsVerdictModalOpen(false)}
        onUnpinClue={onTogglePin}
        onSubmitVerdict={(selectedCause) => {
          setIsVerdictModalOpen(false);
          onSubmitVerdict(selectedCause);
        }}
      />
    </div>
  );
}
