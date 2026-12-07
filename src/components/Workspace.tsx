import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BatteryCharging,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  Fan,
  FileCheck2,
  Pause,
  Play,
  Radio,
  RotateCcw,
} from 'lucide-react';
import { EVIDENCE_PANELS, SUBSYSTEMS, getPanelMeta } from '../domain/subsystems';
import { TELEMETRY_STEP_SEC, getFrameAtTime } from '../domain/telemetryBuilder';
import type { CaseData, ComponentId, EvidencePanelId } from '../domain/types';
import { EvidencePinboard } from './EvidencePinboard';
import { FlightPathPanel } from './panels/FlightPathPanel';
import { GpsImuPanel } from './panels/GpsImuPanel';
import { MessageLogPanel } from './panels/MessageLogPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { VibrationPanel } from './panels/VibrationPanel';

interface WorkspaceProps {
  caseData: CaseData;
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

export function Workspace({ caseData, onBackToDesk, onOpenBrief }: WorkspaceProps) {
  const [activePanel, setActivePanel] = useState<EvidencePanelId>('flight_path');
  const [selectedSubsystem, setSelectedSubsystem] = useState<ComponentId>('flight_controller');
  const [inspectedSubsystems, setInspectedSubsystems] = useState<ReadonlySet<ComponentId>>(
    () => new Set<ComponentId>(['flight_controller']),
  );
  const [pinnedClueIds, setPinnedClueIds] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(caseData.faultOnsetSec);
  const [isPlaying, setIsPlaying] = useState(false);
  const [viewportCollapsed, setViewportCollapsed] = useState(true);
  const [isVerdictPreviewOpen, setIsVerdictPreviewOpen] = useState(false);

  const verdictDialogRef = useRef<HTMLDialogElement>(null);
  const verdictHeadingId = useId();
  const scrubberId = useId();

  // Reset state cleanly if switching cases
  useEffect(() => {
    setActivePanel('flight_path');
    setSelectedSubsystem('flight_controller');
    setInspectedSubsystems(new Set<ComponentId>(['flight_controller']));
    setPinnedClueIds(new Set<string>());
    setCurrentTimeSec(caseData.faultOnsetSec);
    setIsPlaying(false);
  }, [caseData.id, caseData.faultOnsetSec]);

  // Playback timer synced at 2 Hz (0.5s step)
  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timer = window.setInterval(() => {
      setCurrentTimeSec((prev) => {
        const next = Math.round((prev + TELEMETRY_STEP_SEC) * 10) / 10;
        if (next >= caseData.impactSec) {
          setIsPlaying(false);
          return caseData.impactSec;
        }
        return next;
      });
    }, 350);

    return () => window.clearInterval(timer);
  }, [isPlaying, caseData.impactSec]);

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

  // Native <dialog> open/close sync + Safari light-dismiss fallback
  useEffect(() => {
    const dialog = verdictDialogRef.current;
    if (!dialog) {
      return;
    }
    if (isVerdictPreviewOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isVerdictPreviewOpen && dialog.open) {
      dialog.close();
    }
  }, [isVerdictPreviewOpen]);

  useEffect(() => {
    const dialog = verdictDialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const activeFrame = useMemo(
    () => getFrameAtTime(caseData.frames, currentTimeSec),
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

  const handleSelectSubsystem = (subsystemId: ComponentId, defaultPanel: EvidencePanelId) => {
    setSelectedSubsystem(subsystemId);
    setActivePanel(defaultPanel);
    setInspectedSubsystems((prev) => {
      if (prev.has(subsystemId)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(subsystemId);
      return next;
    });
  };

  const handleTogglePin = (clueId: string) => {
    setPinnedClueIds((prev) => {
      const next = new Set(prev);
      if (next.has(clueId)) {
        next.delete(clueId);
      } else {
        next.add(clueId);
      }
      return next;
    });
  };

  const handleJumpToTime = (t: number) => {
    setIsPlaying(false);
    setCurrentTimeSec(Math.min(caseData.impactSec, Math.max(0, t)));
  };

  const handleJumpToClue = (panel: EvidencePanelId, t?: number) => {
    setActivePanel(panel);
    if (t !== undefined) {
      handleJumpToTime(t);
    }
  };

  const handleTogglePlay = () => {
    if (currentTimeSec >= caseData.impactSec) {
      setCurrentTimeSec(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  const activePanelMeta = getPanelMeta(activePanel);

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 px-4 py-4 sm:px-6">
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
          <div className="flex items-center gap-2 pl-1">
            <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
              {caseData.code}
            </span>
            <h1 className="text-sm font-semibold text-[#E5E7EB] sm:text-base">
              {caseData.title}
            </h1>
          </div>
        </div>

        {/* Synced Flight Time Scrubber */}
        <div className="flex flex-1 flex-wrap items-center gap-3 rounded-md border border-[#1F2937] bg-[#0B0F14] px-3 py-2 xl:max-w-xl">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause flight playback' : 'Play flight playback'}
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => handleJumpToTime(0)}
              aria-label="Reset scrubber to 0.0s"
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#1F2937] bg-[#11161D] text-[#94A3B8] hover:text-[#E5E7EB]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex min-w-[160px] flex-1 items-center gap-2.5">
            <label htmlFor={scrubberId} className="sr-only">
              Flight time scrubber in seconds
            </label>
            <input
              id={scrubberId}
              type="range"
              min={0}
              max={caseData.impactSec}
              step={TELEMETRY_STEP_SEC}
              value={currentTimeSec}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentTimeSec(Number(e.target.value));
              }}
              className="w-full"
            />
          </div>

          <div className="font-mono text-xs tabular-nums text-[#E5E7EB]">
            <span className="text-[#38BDF8]">{currentTimeSec.toFixed(1)}s</span>
            <span className="text-[#94A3B8]"> / {caseData.impactSec.toFixed(1)}s</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsVerdictPreviewOpen(true)}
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
        {/* Left Column: Drone Subsystems + Collapsible 3D Viewport Slot */}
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

          {/* Collapsible 3D Wreckage Viewport Placeholder (Step 3) */}
          <div className="rounded-lg border border-[#1F2937] bg-[#11161D]">
            <button
              type="button"
              onClick={() => setViewportCollapsed((prev) => !prev)}
              aria-expanded={!viewportCollapsed}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-[#94A3B8]">
                <Box className="h-3.5 w-3.5 text-[#38BDF8]" />
                3D Wreckage Viewport (Step 3)
              </span>
              {viewportCollapsed ? (
                <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
              ) : (
                <ChevronUp className="h-4 w-4 text-[#94A3B8]" />
              )}
            </button>
            {!viewportCollapsed && (
              <div className="border-t border-[#1F2937] p-3">
                <div className="flex h-36 flex-col items-center justify-center rounded border border-dashed border-[#1F2937] bg-[#0B0F14] p-3 text-center">
                  <Box className="h-6 w-6 text-[#94A3B8]/70" />
                  <p className="mt-2 text-xs font-medium text-[#E5E7EB]">
                    Procedural 3D Crash Diorama
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    Site: {caseData.crashSitePose.environment} · Pose{' '}
                    {caseData.crashSitePose.rotationDeg.join('°/')}°
                  </p>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center Column: 5 Interactive Evidence Panels */}
        <main className="rounded-lg border border-[#1F2937] bg-[#11161D] lg:col-span-6">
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
                <kbd className="rounded border border-[#1F2937] px-1">5</kbd>
              </span>
            </div>

            {activePanel === 'flight_path' && (
              <FlightPathPanel
                frames={caseData.frames}
                activeFrame={activeFrame}
                currentTimeSec={currentTimeSec}
                impactSec={caseData.impactSec}
                clues={cluesForActivePanel}
                pinnedClueIds={pinnedClueIds}
                onTogglePin={handleTogglePin}
                onJumpToTime={handleJumpToTime}
              />
            )}

            {activePanel === 'gps_imu' && (
              <GpsImuPanel
                frames={caseData.frames}
                activeFrame={activeFrame}
                currentTimeSec={currentTimeSec}
                clues={cluesForActivePanel}
                pinnedClueIds={pinnedClueIds}
                onTogglePin={handleTogglePin}
                onJumpToTime={handleJumpToTime}
              />
            )}

            {activePanel === 'message_log' && (
              <MessageLogPanel
                messages={caseData.messages}
                currentTimeSec={currentTimeSec}
                clues={cluesForActivePanel}
                pinnedClueIds={pinnedClueIds}
                onTogglePin={handleTogglePin}
                onJumpToTime={handleJumpToTime}
              />
            )}

            {activePanel === 'vibration' && (
              <VibrationPanel
                spectrum={caseData.vibrationSpectrum}
                activeFrame={activeFrame}
                currentTimeSec={currentTimeSec}
                clues={cluesForActivePanel}
                pinnedClueIds={pinnedClueIds}
                onTogglePin={handleTogglePin}
                onJumpToTime={handleJumpToTime}
              />
            )}

            {activePanel === 'timeline' && (
              <TimelinePanel
                events={caseData.events}
                currentTimeSec={currentTimeSec}
                clues={cluesForActivePanel}
                pinnedClueIds={pinnedClueIds}
                onTogglePin={handleTogglePin}
                onJumpToTime={handleJumpToTime}
              />
            )}
          </div>
        </main>

        {/* Right Column: Evidence Pinboard */}
        <div className="lg:col-span-3">
          <EvidencePinboard
            pinnedClues={pinnedClues}
            onUnpin={handleTogglePin}
            onClearAll={() => setPinnedClueIds(new Set<string>())}
            onJumpToClue={handleJumpToClue}
          />
        </div>
      </div>

      {/* Native <dialog> Modal for Step 2 Verdict Preview */}
      <dialog
        ref={verdictDialogRef}
        closedby="any"
        aria-labelledby={verdictHeadingId}
        onClose={() => setIsVerdictPreviewOpen(false)}
        className="m-auto w-full max-w-lg rounded-lg border border-[#1F2937] bg-[#11161D] p-6 text-[#E5E7EB] shadow-2xl"
      >
        <h1 id={verdictHeadingId} className="text-lg font-semibold text-[#E5E7EB]">
          Verdict Submission — Unlocks in Step 2
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
          Your Evidence Pinboard currently holds{' '}
          <strong className="font-mono tabular-nums text-[#38BDF8]">
            {pinnedClues.length}
          </strong>{' '}
          pinned {pinnedClues.length === 1 ? 'observation' : 'observations'} for{' '}
          <span className="font-mono text-[#E5E7EB]">{caseData.code}</span>.
        </p>

        {pinnedClues.length > 0 && (
          <ul className="mt-3 max-h-40 space-y-1.5 overflow-y-auto rounded border border-[#1F2937] bg-[#0B0F14] p-2.5 text-xs text-[#94A3B8]">
            {pinnedClues.map((clue) => (
              <li key={clue.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-[#E5E7EB]">{clue.label}</span>
                {clue.timestamp !== undefined && (
                  <span className="font-mono tabular-nums text-[#38BDF8]">
                    {clue.timestamp.toFixed(1)}s
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}

        <p className="mt-3 text-xs leading-relaxed text-[#94A3B8]">
          Step 2 will add the root-cause selector, precision/recall evidence scoring rubric,
          plain-English clue breakdown, and defensive mitigation guide.
        </p>

        <form method="dialog" className="mt-5 flex justify-end">
          <button
            type="submit"
            autoFocus
            className="rounded-md border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-4 py-1.5 text-sm font-medium text-[#38BDF8] hover:bg-[#38BDF8]/30"
          >
            Return to Workspace
          </button>
        </form>
      </dialog>
    </div>
  );
}
