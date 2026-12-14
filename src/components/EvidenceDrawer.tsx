import { lazy, Suspense, useMemo, useEffect } from 'react';
import { X } from 'lucide-react';
import { EVIDENCE_PANELS, getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, ComponentId, EvidencePanelId, TelemetryFrame } from '../domain/types';
import { playSwitchClick } from '../lib/soundFx';
import { ViewBoundary } from './ViewBoundary';
import { MessageLogPanel } from './panels/MessageLogPanel';
import { TimelinePanel } from './panels/TimelinePanel';

const FlightPathPanel = lazy(() =>
  import('./panels/FlightPathPanel').then((m) => ({ default: m.FlightPathPanel })),
);

const GpsImuPanel = lazy(() => import('./panels/GpsImuPanel').then((m) => ({ default: m.GpsImuPanel })));

const VibrationPanel = lazy(() =>
  import('./panels/VibrationPanel').then((m) => ({ default: m.VibrationPanel })),
);

interface EvidenceDrawerProps {
  caseData: CaseData;
  activeFrame: TelemetryFrame;
  activePanel: EvidencePanelId;
  selectedSubsystem: ComponentId | null;
  pinnedClueIds: ReadonlySet<string>;
  isDrawerOpen: boolean;
  postVerdictReview: boolean;
  onTogglePin: (id: string) => void;
  onActivePanelChange: (id: EvidencePanelId) => void;
  onDrawerOpenChange: (open: boolean) => void;
  onSeek: (time: number) => void;
}

export function EvidenceDrawer({
  caseData,
  activeFrame,
  activePanel,
  selectedSubsystem,
  pinnedClueIds,
  isDrawerOpen,
  postVerdictReview,
  onTogglePin,
  onActivePanelChange,
  onDrawerOpenChange,
  onSeek,
}: EvidenceDrawerProps) {
  const currentTimeSec = activeFrame.t;
  useEffect(() => {
    if (isDrawerOpen)
      document
        .getElementById(`tab-${activePanel}`)
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [isDrawerOpen, activePanel]);

  const cluesForActivePanel = useMemo(
    () => caseData.clues.filter((clue) => clue.panel === activePanel),
    [caseData.clues, activePanel],
  );

  const evidenceProps = {
    currentTimeSec,
    clues: cluesForActivePanel,
    pinnedClueIds,
    onTogglePin: (id: string) => {
      const observation = cluesForActivePanel.find((c) => c.id === id);
      if (!pinnedClueIds.has(id) && observation?.timestamp !== undefined) onSeek(observation.timestamp);
      onTogglePin(id);
    },
    onJumpToTime: onSeek,
  };
  const reviewProps = {
    ...evidenceProps,
    faultOnsetSec: caseData.faultOnsetSec,
    impactSec: caseData.impactSec,
    postVerdictReview,
  };
  const activePanelMeta = getPanelMeta(activePanel);
  return (
    <aside
      aria-label="Black-Box Telemetry Drawer"
      aria-hidden={!isDrawerOpen}
      inert={!isDrawerOpen}
      className={`telemetry-drawer fixed top-[88px] right-3 bottom-3 z-30 flex w-[490px] max-w-[calc(100vw-24px)] flex-col overflow-hidden border border-[#242930] bg-[#0D0F12]/95 shadow-2xl backdrop-blur-md transition-transform duration-250 ease-out ${
        isDrawerOpen ? 'pointer-events-auto translate-x-0' : 'pointer-events-none translate-x-[108%]'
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
                aria-controls="evidence-panel"
                tabIndex={selected ? 0 : -1}
                onKeyDown={(event) => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                  event.preventDefault();
                  const count = EVIDENCE_PANELS.length;
                  const index = EVIDENCE_PANELS.indexOf(panel);
                  const next =
                    event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? count - 1
                        : (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count;
                  const target = EVIDENCE_PANELS[next]!;
                  onActivePanelChange(target.id);
                  document.getElementById(`tab-${target.id}`)?.focus();
                }}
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
            INSPECTING · {getSubsystemMeta(selectedSubsystem).name}
          </span>
        )}
      </div>

      <div
        id="evidence-panel"
        role="tabpanel"
        aria-labelledby={`tab-${activePanel}`}
        key={activePanel}
        className="hw-scroll flex-1 overflow-y-auto px-3 py-3 select-text sm:px-5"
      >
        {isDrawerOpen && (
          <ViewBoundary
            fallback={
              <p role="alert" className="p-3 text-sm text-[#efc26a]">
                This panel couldn’t load. Other tabs and your pinned clues are still available. Check
                your connection before reloading. Reloading clears unsaved pins.
              </p>
            }
          >
            <Suspense fallback={<p role="status">Loading telemetry…</p>}>
              {activePanel === 'flight_path' && (
                <FlightPathPanel
                  {...reviewProps}
                  frames={caseData.frames}
                  activeFrame={activeFrame}
                  flightDurationSec={caseData.flightDurationSec}
                />
              )}
              {activePanel === 'gps_imu' && (
                <GpsImuPanel {...reviewProps} frames={caseData.frames} activeFrame={activeFrame} />
              )}
              {activePanel === 'message_log' && (
                <MessageLogPanel {...evidenceProps} messages={caseData.messages} />
              )}
              {activePanel === 'vibration' && (
                <VibrationPanel
                  {...reviewProps}
                  spectrum={caseData.vibrationSpectrum}
                  activeFrame={activeFrame}
                />
              )}
              {activePanel === 'timeline' && <TimelinePanel {...reviewProps} events={caseData.events} />}
            </Suspense>
          </ViewBoundary>
        )}
      </div>
    </aside>
  );
}
