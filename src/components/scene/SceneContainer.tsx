import { ViewBoundary } from '../ViewBoundary';
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Crosshair, Layers, Navigation, RotateCcw, Route, Sun } from 'lucide-react';
import { computeReplayOverviewPreset, projectTrajectoryToScene } from '../../domain/replayMath';
import { OVERVIEW_CAMERA_PRESET, getSubsystemCameraPreset } from '../../domain/scenePresets';
import { ReplaySchematic2D, SubsystemSchematic2D } from './Schematics';
import type { CaseData, ComponentId } from '../../domain/types';
import { isWebGLAvailable } from '../../lib/webgl';
import { AnimatedTopoRadar2D } from './AnimatedTopoRadar2D';
import type { CameraFocusRequest } from './CameraRig';

// One capability probe per page. Each canvas handles its own context loss.
let supportsWebGL: boolean | undefined;

const CrashSceneCanvas = lazy(() => import('./CrashSceneCanvas'));

export type SceneViewMode = 'attract' | 'wreckage' | 'replay';
export type SceneQualityMode = 'high' | 'low';

interface SceneContainerProps {
  caseData: CaseData;
  sceneMode: SceneViewMode;
  previewIndex?: number;
  headless?: boolean;
  currentTimeSec: number;
  showVerdictMarkers: boolean;
  selectedSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  focusSeq: number;
  focusFromExternal: boolean;
  resetCameraSeq?: number;
  heightClass?: string;
  xrayMode?: boolean;
  onXrayModeChange?: (val: boolean) => void;
  qualityMode?: SceneQualityMode;
  onQualityModeChange?: (val: SceneQualityMode) => void;
  showGpsTrack?: boolean;
  onShowGpsTrackChange?: (val: boolean) => void;
  followDrone?: boolean;
  onFollowDroneChange?: (val: boolean) => void;
  force2DOnly?: boolean;
  onForce2DOnlyChange?: (val: boolean) => void;
  onHoverSubsystemChange?: (id: ComponentId | null) => void;
  onWebGLStatusChange?: (status: { show2D: boolean }) => void;
  onYawChange?: (yawDeg: number) => void;
  onSelectSubsystem: (id: ComponentId) => void;
  onJumpToTime: (t: number) => void;
}

export function SceneContainer({
  caseData,
  sceneMode,
  previewIndex = 0,
  headless = false,
  currentTimeSec,
  showVerdictMarkers,
  selectedSubsystem,
  inspectedSubsystems,
  focusSeq,
  focusFromExternal,
  resetCameraSeq = 0,
  heightClass = 'h-64',
  xrayMode: controlledXrayMode,
  onXrayModeChange,
  qualityMode: controlledQualityMode,
  onQualityModeChange,
  showGpsTrack: controlledShowGpsTrack,
  onShowGpsTrackChange,
  followDrone: controlledFollowDrone,
  onFollowDroneChange,
  force2DOnly: controlledForce2DOnly,
  onForce2DOnlyChange,
  onHoverSubsystemChange,
  onWebGLStatusChange,
  onYawChange,
  onSelectSubsystem,
  onJumpToTime,
}: SceneContainerProps) {
  const [webglSupported] = useState<boolean>(() => (supportsWebGL ??= isWebGLAvailable()));
  const [contextLost, setContextLost] = useState(false);
  const [renderError, setRenderError] = useState(false);

  const [internalForce2DOnly, setInternalForce2DOnly] = useState(false);
  const [internalXrayMode, setInternalXrayMode] = useState(false);
  const [internalQualityMode, setInternalQualityMode] = useState<SceneQualityMode>('high');
  const [internalShowGpsTrack, setInternalShowGpsTrack] = useState(true);
  const [internalFollowDrone, setInternalFollowDrone] = useState(false);

  const [hoveredSubsystem, setHoveredSubsystem] = useState<ComponentId | null>(null);
  const [reset, setReset] = useState({ seq: 0, focus: 0, caseId: caseData.id });

  const force2DOnly = controlledForce2DOnly ?? internalForce2DOnly;
  const xrayMode = controlledXrayMode ?? internalXrayMode;
  const qualityMode = controlledQualityMode ?? internalQualityMode;
  const showGpsTrack = controlledShowGpsTrack ?? internalShowGpsTrack;
  const followDrone = controlledFollowDrone ?? internalFollowDrone;

  const updateForce2DOnly = onForce2DOnlyChange ?? setInternalForce2DOnly;
  const updateXrayMode = onXrayModeChange ?? setInternalXrayMode;
  const updateQualityMode = onQualityModeChange ?? setInternalQualityMode;
  const updateShowGpsTrack = onShowGpsTrackChange ?? setInternalShowGpsTrack;
  const updateFollowDrone = onFollowDroneChange ?? setInternalFollowDrone;

  const handleHoverSubsystem = useCallback(
    (id: ComponentId | null) => {
      setHoveredSubsystem(id);
      onHoverSubsystemChange?.(id);
    },
    [onHoverSubsystemChange],
  );

  const projection = useMemo(() => projectTrajectoryToScene(caseData.frames), [caseData.frames]);
  const replayOverviewPreset = useMemo(() => computeReplayOverviewPreset(projection), [projection]);

  const focusRequest = useMemo<CameraFocusRequest>(() => {
    const focused =
      sceneMode === 'wreckage' &&
      selectedSubsystem &&
      focusSeq > 0 &&
      (reset.caseId !== caseData.id || focusSeq !== reset.focus);
    return {
      seq: reset.seq + resetCameraSeq + focusSeq,
      preset: focused
        ? getSubsystemCameraPreset(selectedSubsystem)
        : sceneMode === 'replay'
          ? replayOverviewPreset
          : OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: Boolean(focused && focusFromExternal),
    };
  }, [
    caseData.id,
    sceneMode,
    selectedSubsystem,
    focusSeq,
    reset,
    resetCameraSeq,
    replayOverviewPreset,
    focusFromExternal,
  ]);

  const handleResetCamera = useCallback(() => {
    updateFollowDrone(false);
    setReset((prev) => ({ seq: prev.seq + 1, focus: focusSeq, caseId: caseData.id }));
  }, [caseData.id, focusSeq, updateFollowDrone]);

  const show2D = force2DOnly || !webglSupported || contextLost || renderError;

  useEffect(() => {
    onWebGLStatusChange?.({ show2D });
  }, [show2D, onWebGLStatusChange]);

  useEffect(() => {
    if (show2D) onYawChange?.(0);
  }, [show2D, onYawChange]);

  // Keyboard shortcuts X (X-Ray) and R (Reset Camera) when in active inspection
  useEffect(() => {
    if (sceneMode === 'attract') {
      return;
    }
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
      const key = event.key.toLowerCase();
      if (key === 'x' && !show2D && sceneMode === 'wreckage') {
        updateXrayMode(!xrayMode);
      } else if (key === 'r' && !show2D) {
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show2D, sceneMode, handleResetCamera, updateXrayMode, xrayMode]);

  const fallbackReason = force2DOnly
    ? '2D RADAR MODE'
    : contextLost
      ? 'WEBGL CONTEXT LOST — 2D RADAR'
      : renderError
        ? '3D RENDERER UNAVAILABLE — 2D RADAR'
        : 'WEBGL UNAVAILABLE — 2D RADAR';

  const fallbackNode =
    sceneMode === 'replay' ? (
      <ReplaySchematic2D
        caseData={caseData}
        currentTimeSec={currentTimeSec}
        showGpsTrack={showGpsTrack}
        showVerdictMarkers={showVerdictMarkers}
        reasonLabel={`${fallbackReason} · FLIGHT REPLAY`}
        onJumpToTime={onJumpToTime}
      />
    ) : sceneMode === 'attract' ? (
      <div className="relative h-full w-full overflow-hidden bg-[#0A0B0D]">
        <AnimatedTopoRadar2D />
      </div>
    ) : (
      <SubsystemSchematic2D
        crashSitePose={caseData.crashSitePose}
        selectedSubsystem={selectedSubsystem}
        hoveredSubsystem={hoveredSubsystem}
        inspectedSubsystems={inspectedSubsystems}
        reasonLabel={`${fallbackReason} · SELECT SUBSYSTEM`}
        onSelectSubsystem={onSelectSubsystem}
        onHoverSubsystem={handleHoverSubsystem}
      />
    );

  const viewportBody = (
    <div className={`relative w-full bg-[#0A0B0D] ${headless ? 'h-full' : heightClass}`}>
      {show2D ? (
        fallbackNode
      ) : (
        <ViewBoundary onError={() => setRenderError(true)} fallback={fallbackNode}>
          <Suspense
            fallback={
              <div className="relative h-full w-full overflow-hidden bg-[#0A0B0D]">
                <AnimatedTopoRadar2D />
                <div className="pointer-events-none absolute right-4 bottom-4 border border-[#242930] bg-[#0D0F12]/80 px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#7A838E] uppercase backdrop-blur-md">
                  INITIALIZING 3D RECON OPTICS...
                </div>
              </div>
            }
          >
            <CrashSceneCanvas
              caseData={caseData}
              sceneMode={sceneMode}
              previewIndex={previewIndex}
              currentTimeSec={currentTimeSec}
              showGpsTrack={showGpsTrack}
              followDrone={followDrone}
              showVerdictMarkers={showVerdictMarkers}
              selectedSubsystem={selectedSubsystem}
              hoveredSubsystem={hoveredSubsystem}
              inspectedSubsystems={inspectedSubsystems}
              xrayMode={xrayMode}
              qualityMode={qualityMode}
              projection={projection}
              focusRequest={focusRequest}
              onSelectSubsystem={onSelectSubsystem}
              onHoverSubsystem={handleHoverSubsystem}
              onJumpToTime={onJumpToTime}
              onYawChange={onYawChange}
              onContextLost={() => setContextLost(true)}
            />
          </Suspense>

          {!headless && (
            <>
              <div aria-hidden="true" className="recon-vignette pointer-events-none absolute inset-0" />
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="hw-glass rounded-[2px] border px-2.5 py-1 font-mono text-[11px] text-[#F2F0EA]">
                  <span className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[#E2B753]">
                      <span className="h-2 w-2 bg-[#E2B753]" />
                      REFERENCE
                    </span>
                    {showGpsTrack && (
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          showVerdictMarkers ? 'text-[#FF4D1A]' : 'text-[#5B8FB9]'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 ${showVerdictMarkers ? 'bg-[#FF4D1A]' : 'bg-[#5B8FB9]'}`}
                        />
                        GPS TRACK
                      </span>
                    )}
                  </span>
                </span>
                <span className="hw-glass rounded-[2px] border px-2 py-1 font-mono text-[10px] tabular-nums text-[#7A838E]">
                  t = {currentTimeSec.toFixed(1)}s · {followDrone ? 'FOLLOW' : 'OVERVIEW'}
                </span>
              </div>
            </>
          )}
        </ViewBoundary>
      )}
    </div>
  );

  if (headless) {
    return (
      <div
        aria-label={
          sceneMode === 'replay'
            ? '3D Flight Replay Viewport'
            : sceneMode === 'attract'
              ? 'Live Crash Site Recon Backdrop'
              : '3D Wreckage Inspection Viewport'
        }
        className="relative h-full w-full overflow-hidden bg-[#0A0B0D]"
      >
        {viewportBody}
      </div>
    );
  }

  return (
    <section
      aria-label={
        sceneMode === 'replay' ? '3D Flight Replay Viewport' : '3D Wreckage Inspection Viewport'
      }
      className="overflow-hidden rounded-[2px] border border-[#242930] bg-[#0D0F12]"
    >
      {/* Compact Industrial Hardware Toolbar for Embedded Scene (ResultScreen) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242930] bg-[#0D0F12] px-3 py-2 font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Route className="h-3.5 w-3.5 text-[#E2B753]" />
            <h2 className="text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
              3D FLIGHT RECONSTRUCTION
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateShowGpsTrack(!showGpsTrack)}
            aria-pressed={showGpsTrack}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
              showGpsTrack
                ? 'border-[#5B8FB9] bg-[#5B8FB9]/20 text-[#F2F0EA]'
                : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E] hover:text-[#F2F0EA]'
            } disabled:opacity-45`}
          >
            <Navigation className="h-3 w-3" />
            GPS TRACK
          </button>
          <button
            type="button"
            disabled={show2D}
            onClick={() => updateFollowDrone(!followDrone)}
            aria-pressed={followDrone}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
              followDrone && !show2D
                ? 'border-[#E2B753] bg-[#E2B753]/15 text-[#E2B753]'
                : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E] hover:text-[#F2F0EA]'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Crosshair className="h-3 w-3" />
            FOLLOW
          </button>

          <button
            type="button"
            disabled={show2D}
            onClick={() => updateQualityMode(qualityMode === 'high' ? 'low' : 'high')}
            aria-pressed={qualityMode === 'high'}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
              qualityMode === 'high' && !show2D
                ? 'border-[#242930] bg-[#14171C] text-[#F2F0EA]'
                : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E]'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Sun className="h-3 w-3" />
            {qualityMode === 'high' ? 'HIGH' : 'LOW'}
          </button>

          <button
            type="button"
            disabled={show2D}
            onClick={handleResetCamera}
            title="Reset 3D camera overview (Shortcut: R)"
            className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D] px-2 py-1 text-[11px] font-medium text-[#7A838E] hover:border-[#7A838E] hover:text-[#F2F0EA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3 w-3" />
            RESET
          </button>

          <button
            type="button"
            onClick={() => updateForce2DOnly(!force2DOnly)}
            aria-pressed={force2DOnly}
            className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium ${
              force2DOnly
                ? 'border-[#FF4D1A] bg-[#FF4D1A]/15 text-[#FF4D1A]'
                : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E] hover:text-[#F2F0EA]'
            }`}
          >
            <Layers className="h-3 w-3" />
            {force2DOnly ? '3D' : '2D'}
          </button>
        </div>
      </div>

      {viewportBody}
    </section>
  );
}
