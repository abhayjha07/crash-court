import {
  Component,
  type ErrorInfo,
  type ReactNode,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Layers,
  Navigation,
  RotateCcw,
  Route,
  Sun,
} from 'lucide-react';
import {
  buildPostVerdictMarkers,
  computeReplayOverviewPreset,
  interpolateTelemetryFrame,
  projectTrajectoryToScene,
} from '../../domain/replayMath';
import {
  OVERVIEW_CAMERA_PRESET,
  getSubsystemCameraPreset,
} from '../../domain/scenePresets';
import { getPanelMeta, getSubsystemMeta } from '../../domain/subsystems';
import type { CaseData, ComponentId, CrashSitePose } from '../../domain/types';
import { isWebGLAvailable } from '../../lib/webgl';
import type { CameraFocusRequest } from './CameraRig';

const CrashSceneCanvas = lazy(() => import('./CrashSceneCanvas'));

export type SceneViewMode = 'wreckage' | 'replay';
export type SceneQualityMode = 'high' | 'low';

interface SceneErrorBoundaryProps {
  onError: () => void;
  fallback: ReactNode;
  children: ReactNode;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface SubsystemSchematic2DProps {
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  reasonLabel: string;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
}

function SubsystemSchematic2D({
  crashSitePose,
  selectedSubsystem,
  hoveredSubsystem,
  inspectedSubsystems,
  reasonLabel,
  onSelectSubsystem,
  onHoverSubsystem,
}: SubsystemSchematic2DProps) {
  const strokeFor = (id: ComponentId) =>
    selectedSubsystem === id || hoveredSubsystem === id
      ? '#D9A441'
      : inspectedSubsystems.has(id)
        ? '#5E7F5A'
        : '#E4572E';

  const fillFor = (id: ComponentId) =>
    selectedSubsystem === id
      ? 'rgba(217, 164, 65, 0.28)'
      : hoveredSubsystem === id
        ? 'rgba(228, 87, 46, 0.16)'
        : inspectedSubsystems.has(id)
          ? 'rgba(94, 127, 90, 0.14)'
          : '#E8DCC2';

  const interactiveGroupProps = (id: ComponentId, label: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': `Inspect ${label}`,
    onClick: () => onSelectSubsystem(id),
    onMouseEnter: () => onHoverSubsystem(id),
    onMouseLeave: () => onHoverSubsystem(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelectSubsystem(id);
      }
    },
    className: 'cursor-pointer focus:outline-none',
  });

  return (
    <div className="graph-paper flex h-full flex-col justify-between p-4 text-[#2B2118]">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#C9B99B] bg-[#E8DCC2]/95 px-3 py-1.5 text-[11px]">
        <span className="font-stamp text-[#6B5B4A] uppercase">{reasonLabel}</span>
        <span className="font-mono text-[#2B2118]">
          Site: {crashSitePose.environment} · Pose {crashSitePose.rotationDeg.join('°/')}°
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center py-2">
        <svg
          viewBox="0 0 400 210"
          className="h-52 w-full max-w-[440px]"
          role="img"
          aria-label="Interactive 2D drone subsystem blueprint schematic"
        >
          {/* X-Frame Arms & Propellers */}
          <g {...interactiveGroupProps('propellers', 'Propellers & Motors')}>
            <line
              x1="120"
              y1="45"
              x2="280"
              y2="165"
              stroke={strokeFor('propellers')}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <line
              x1="280"
              y1="45"
              x2="120"
              y2="165"
              stroke={strokeFor('propellers')}
              strokeWidth="6"
              strokeLinecap="round"
            />
            {[
              { x: 112, y: 40, label: 'M2' },
              { x: 288, y: 40, label: 'M1' },
              { x: 288, y: 170, label: 'M3' },
              { x: 112, y: 170, label: 'M4' },
            ].map((m) => (
              <g key={m.label}>
                <circle
                  cx={m.x}
                  cy={m.y}
                  r="24"
                  fill={fillFor('propellers')}
                  stroke={strokeFor('propellers')}
                  strokeWidth="1.75"
                  strokeDasharray="4 3"
                />
                <circle
                  cx={m.x}
                  cy={m.y}
                  r="9"
                  fill="#F2E9D5"
                  stroke={strokeFor('propellers')}
                  strokeWidth="1.5"
                />
                <text
                  x={m.x}
                  y={m.y + 3}
                  textAnchor="middle"
                  fill="#2B2118"
                  fontSize="8"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {m.label}
                </text>
              </g>
            ))}
          </g>

          {/* Chassis Outline */}
          <rect
            x="166"
            y="66"
            width="68"
            height="78"
            rx="2"
            fill="#E8DCC2"
            stroke="#6B5B4A"
            strokeWidth="1.5"
          />

          {/* Battery */}
          <g {...interactiveGroupProps('battery', 'Battery & Power')}>
            <rect
              x="174"
              y="112"
              width="52"
              height="26"
              rx="2"
              fill={fillFor('battery')}
              stroke={strokeFor('battery')}
              strokeWidth="1.75"
            />
            <text
              x="200"
              y="128"
              textAnchor="middle"
              fill="#2B2118"
              fontSize="8"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              4S LIPO
            </text>
          </g>

          {/* Flight Controller / IMU */}
          <g {...interactiveGroupProps('flight_controller', 'Flight Controller / IMU')}>
            <rect
              x="176"
              y="74"
              width="48"
              height="32"
              rx="2"
              fill={fillFor('flight_controller')}
              stroke={strokeFor('flight_controller')}
              strokeWidth="1.75"
            />
            <text
              x="200"
              y="93"
              textAnchor="middle"
              fill="#2B2118"
              fontSize="8"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              FC / IMU
            </text>
          </g>

          {/* GPS Module */}
          <g {...interactiveGroupProps('gps_module', 'GPS Module')}>
            <circle
              cx="200"
              cy="44"
              r="18"
              fill={fillFor('gps_module')}
              stroke={strokeFor('gps_module')}
              strokeWidth="1.75"
            />
            <text
              x="200"
              y="47"
              textAnchor="middle"
              fill="#2B2118"
              fontSize="8"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              GPS
            </text>
          </g>

          {/* Telemetry Radio */}
          <g {...interactiveGroupProps('telemetry_radio', 'Telemetry Radio')}>
            <rect
              x="130"
              y="88"
              width="30"
              height="34"
              rx="2"
              fill={fillFor('telemetry_radio')}
              stroke={strokeFor('telemetry_radio')}
              strokeWidth="1.75"
            />
            <text
              x="145"
              y="108"
              textAnchor="middle"
              fill="#2B2118"
              fontSize="7.5"
              fontFamily="IBM Plex Mono, monospace"
              fontWeight="600"
            >
              RADIO
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}

interface ReplaySchematic2DProps {
  caseData: CaseData;
  currentTimeSec: number;
  showGpsTrack: boolean;
  showVerdictMarkers: boolean;
  reasonLabel: string;
  onJumpToTime: (t: number) => void;
}

function ReplaySchematic2D({
  caseData,
  currentTimeSec,
  showGpsTrack,
  showVerdictMarkers,
  reasonLabel,
  onJumpToTime,
}: ReplaySchematic2DProps) {
  const interp = useMemo(
    () => interpolateTelemetryFrame(caseData.frames, currentTimeSec),
    [caseData.frames, currentTimeSec],
  );
  const projection = useMemo(
    () => projectTrajectoryToScene(caseData.frames),
    [caseData.frames],
  );
  const markers = useMemo(
    () => (showVerdictMarkers ? buildPostVerdictMarkers(caseData, projection) : []),
    [showVerdictMarkers, caseData, projection],
  );

  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;
  for (const frame of caseData.frames) {
    minX = Math.min(minX, frame.truePos[0], frame.gpsPos[0]);
    maxX = Math.max(maxX, frame.truePos[0], frame.gpsPos[0]);
    minY = Math.min(minY, frame.truePos[1], frame.gpsPos[1]);
    maxY = Math.max(maxY, frame.truePos[1], frame.gpsPos[1]);
  }
  const span = Math.max(24, maxX - minX + 12, maxY - minY + 12);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const halfSpan = span / 2;

  const w = 380;
  const h = 195;
  const padX = 36;
  const padY = 18;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2;

  const px = (x: number) => padX + ((x - (midX - halfSpan)) / (halfSpan * 2)) * plotW;
  const py = (y: number) => h - padY - ((y - (midY - halfSpan)) / (halfSpan * 2)) * plotH;

  const truePathAll = caseData.frames
    .map((f) => `${px(f.truePos[0]).toFixed(1)},${py(f.truePos[1]).toFixed(1)}`)
    .join(' ');
  const gpsPathAll = caseData.frames
    .map((f) => `${px(f.gpsPos[0]).toFixed(1)},${py(f.gpsPos[1]).toFixed(1)}`)
    .join(' ');

  const traversedFrames = caseData.frames.filter((f) => f.t <= currentTimeSec);
  const traversedTruePts = [
    ...traversedFrames.map((f) => `${px(f.truePos[0]).toFixed(1)},${py(f.truePos[1]).toFixed(1)}`),
    `${px(interp.truePos[0]).toFixed(1)},${py(interp.truePos[1]).toFixed(1)}`,
  ].join(' ');
  const traversedGpsPts = [
    ...traversedFrames.map((f) => `${px(f.gpsPos[0]).toFixed(1)},${py(f.gpsPos[1]).toFixed(1)}`),
    `${px(interp.gpsPos[0]).toFixed(1)},${py(interp.gpsPos[1]).toFixed(1)}`,
  ].join(' ');

  const gpsColor = showVerdictMarkers ? '#E4572E' : '#4C6E8A';

  return (
    <div className="graph-paper flex h-full flex-col justify-between p-4 text-[#2B2118]">
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[#C9B99B] bg-[#E8DCC2]/95 px-3 py-1.5 text-[11px]">
        <span className="font-stamp text-[#6B5B4A] uppercase">{reasonLabel}</span>
        <span className="font-mono tabular-nums text-[#2B2118]">
          t = {currentTimeSec.toFixed(1)}s · Alt {interp.baroAltM.toFixed(1)}m · Res{' '}
          {interp.gpsImuResidualM.toFixed(1)}m
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center py-1">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-52 w-full max-w-[440px]"
          role="img"
          aria-label="2D top-down flight replay trajectory"
        >
          <rect
            x={padX}
            y={padY}
            width={plotW}
            height={plotH}
            fill="rgba(232, 220, 194, 0.35)"
            stroke="#C9B99B"
          />

          {/* Ghost Paths */}
          {showGpsTrack && (
            <polyline
              fill="none"
              stroke={gpsColor}
              strokeOpacity="0.32"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              points={gpsPathAll}
            />
          )}
          <polyline
            fill="none"
            stroke="#2B2118"
            strokeOpacity="0.25"
            strokeWidth="1.5"
            points={truePathAll}
          />

          {/* Traversed Paths */}
          {showGpsTrack && (
            <polyline
              fill="none"
              stroke={gpsColor}
              strokeWidth="2"
              strokeDasharray="4 3"
              points={traversedGpsPts}
            />
          )}
          <polyline
            fill="none"
            stroke="#2B2118"
            strokeWidth="2.5"
            points={traversedTruePts}
          />

          {/* Post-Verdict Divergence Tether */}
          {showVerdictMarkers && showGpsTrack && interp.gpsImuResidualM > 2.0 && (
            <line
              x1={px(interp.truePos[0])}
              y1={py(interp.truePos[1])}
              x2={px(interp.gpsPos[0])}
              y2={py(interp.gpsPos[1])}
              stroke="#E4572E"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          )}

          {/* Post-Verdict Markers */}
          {markers.map((m) => {
            const frameAtM = interpolateTelemetryFrame(caseData.frames, m.t);
            const mx = px(frameAtM.truePos[0]);
            const my = py(frameAtM.truePos[1]);
            const color = m.tone === 'red' ? '#B3261E' : '#B47B1B';
            return (
              <g
                key={m.id}
                onClick={() => onJumpToTime(m.t)}
                className="cursor-pointer"
              >
                <circle cx={mx} cy={my} r="5" fill={color} stroke="#F2E9D5" strokeWidth="1.5" />
                <text
                  x={mx + 7}
                  y={my + (m.kind === 'peak' ? -6 : 3)}
                  fill={color}
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {m.kind.toUpperCase()} {m.t.toFixed(1)}s
                </text>
              </g>
            );
          })}

          {/* GPS Ghost Dot */}
          {showGpsTrack && (
            <circle
              cx={px(interp.gpsPos[0])}
              cy={py(interp.gpsPos[1])}
              r="4"
              fill={gpsColor}
              stroke="#F2E9D5"
              strokeWidth="1"
            />
          )}

          {/* Active Drone Dot */}
          <circle
            cx={px(interp.truePos[0])}
            cy={py(interp.truePos[1])}
            r="5.5"
            fill="#D9A441"
            stroke="#2B2118"
            strokeWidth="1.5"
          />
        </svg>
      </div>
    </div>
  );
}

interface SceneContainerProps {
  caseData: CaseData;
  sceneMode: SceneViewMode;
  onSceneModeChange?: (mode: SceneViewMode) => void;
  lockedReplayMode?: boolean;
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
  onSelectSubsystem: (id: ComponentId) => void;
  onJumpToTime: (t: number) => void;
}

export function SceneContainer({
  caseData,
  sceneMode,
  onSceneModeChange,
  lockedReplayMode = false,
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
  onSelectSubsystem,
  onJumpToTime,
}: SceneContainerProps) {
  const [webglSupported] = useState<boolean>(() => isWebGLAvailable());
  const [contextLost, setContextLost] = useState(false);
  const [renderError, setRenderError] = useState(false);

  const [internalForce2DOnly, setInternalForce2DOnly] = useState(false);
  const [internalXrayMode, setInternalXrayMode] = useState(false);
  const [internalQualityMode, setInternalQualityMode] = useState<SceneQualityMode>('high');
  const [internalShowGpsTrack, setInternalShowGpsTrack] = useState(true);
  const [internalFollowDrone, setInternalFollowDrone] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [hoveredSubsystem, setHoveredSubsystem] = useState<ComponentId | null>(null);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest>({
    seq: 0,
    preset: OVERVIEW_CAMERA_PRESET,
    applyDroneTilt: false,
  });

  const force2DOnly = controlledForce2DOnly ?? internalForce2DOnly;
  const xrayMode = controlledXrayMode ?? internalXrayMode;
  const qualityMode = controlledQualityMode ?? internalQualityMode;
  const showGpsTrack = controlledShowGpsTrack ?? internalShowGpsTrack;
  const followDrone = controlledFollowDrone ?? internalFollowDrone;

  const updateForce2DOnly = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next = typeof updater === 'function' ? updater(force2DOnly) : updater;
      if (onForce2DOnlyChange) {
        onForce2DOnlyChange(next);
      } else {
        setInternalForce2DOnly(next);
      }
    },
    [force2DOnly, onForce2DOnlyChange],
  );

  const updateXrayMode = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next = typeof updater === 'function' ? updater(xrayMode) : updater;
      if (onXrayModeChange) {
        onXrayModeChange(next);
      } else {
        setInternalXrayMode(next);
      }
    },
    [xrayMode, onXrayModeChange],
  );

  const updateQualityMode = useCallback(
    (updater: SceneQualityMode | ((prev: SceneQualityMode) => SceneQualityMode)) => {
      const next = typeof updater === 'function' ? updater(qualityMode) : updater;
      if (onQualityModeChange) {
        onQualityModeChange(next);
      } else {
        setInternalQualityMode(next);
      }
    },
    [qualityMode, onQualityModeChange],
  );

  const updateShowGpsTrack = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next = typeof updater === 'function' ? updater(showGpsTrack) : updater;
      if (onShowGpsTrackChange) {
        onShowGpsTrackChange(next);
      } else {
        setInternalShowGpsTrack(next);
      }
    },
    [showGpsTrack, onShowGpsTrackChange],
  );

  const updateFollowDrone = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const next = typeof updater === 'function' ? updater(followDrone) : updater;
      if (onFollowDroneChange) {
        onFollowDroneChange(next);
      } else {
        setInternalFollowDrone(next);
      }
    },
    [followDrone, onFollowDroneChange],
  );

  const handleHoverSubsystem = useCallback(
    (id: ComponentId | null) => {
      setHoveredSubsystem(id);
      onHoverSubsystemChange?.(id);
    },
    [onHoverSubsystemChange],
  );

  const projection = useMemo(
    () => projectTrajectoryToScene(caseData.frames),
    [caseData.frames],
  );
  const replayOverviewPreset = useMemo(
    () => computeReplayOverviewPreset(projection),
    [projection],
  );

  // Reset camera cleanly when switching cases or modes
  useEffect(() => {
    handleHoverSubsystem(null);
    updateFollowDrone(false);
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: sceneMode === 'replay' ? replayOverviewPreset : OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: false,
    }));
  }, [caseData.id, sceneMode, replayOverviewPreset, handleHoverSubsystem, updateFollowDrone]);

  // Smoothly focus subsystem when selected in wreckage mode
  useEffect(() => {
    if (focusSeq === 0 || sceneMode !== 'wreckage' || !selectedSubsystem) {
      return;
    }
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: getSubsystemCameraPreset(selectedSubsystem),
      applyDroneTilt: focusFromExternal,
    }));
  }, [focusSeq, sceneMode, selectedSubsystem, focusFromExternal]);

  const handleResetCamera = useCallback(() => {
    updateFollowDrone(false);
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: sceneMode === 'replay' ? replayOverviewPreset : OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: false,
    }));
  }, [sceneMode, replayOverviewPreset, updateFollowDrone]);

  useEffect(() => {
    if (resetCameraSeq === 0) return;
    handleResetCamera();
  }, [resetCameraSeq, handleResetCamera]);

  const show2D = force2DOnly || !webglSupported || contextLost || renderError;

  useEffect(() => {
    onWebGLStatusChange?.({ show2D });
  }, [show2D, onWebGLStatusChange]);

  // Keyboard shortcuts X (X-Ray) and R (Reset Camera)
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
      const key = event.key.toLowerCase();
      if (key === 'x' && !show2D && sceneMode === 'wreckage') {
        updateXrayMode((prev) => !prev);
      } else if (key === 'r' && !show2D) {
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show2D, sceneMode, handleResetCamera, updateXrayMode]);

  const activeDisplayId = hoveredSubsystem ?? selectedSubsystem;
  const activeMeta = activeDisplayId ? getSubsystemMeta(activeDisplayId) : null;
  const mappedPanel = activeMeta ? getPanelMeta(activeMeta.defaultPanel) : null;

  const fallbackReason = force2DOnly
    ? '2D Blueprint Mode'
    : contextLost
      ? 'WebGL context lost — 2D Fallback'
      : renderError
        ? '3D renderer unavailable — 2D Fallback'
        : 'WebGL unavailable — 2D Fallback';

  const fallbackNode =
    sceneMode === 'replay' ? (
      <ReplaySchematic2D
        caseData={caseData}
        currentTimeSec={currentTimeSec}
        showGpsTrack={showGpsTrack}
        showVerdictMarkers={showVerdictMarkers}
        reasonLabel={`${fallbackReason} · Flight Replay`}
        onJumpToTime={onJumpToTime}
      />
    ) : (
      <SubsystemSchematic2D
        crashSitePose={caseData.crashSitePose}
        selectedSubsystem={selectedSubsystem}
        hoveredSubsystem={hoveredSubsystem}
        inspectedSubsystems={inspectedSubsystems}
        reasonLabel={`${fallbackReason} · Click any subsystem to inspect`}
        onSelectSubsystem={onSelectSubsystem}
        onHoverSubsystem={handleHoverSubsystem}
      />
    );

  const viewportBody = (
    <div className={`relative w-full bg-[#1A1612] ${headless ? 'h-full' : heightClass}`}>
      {show2D ? (
        fallbackNode
      ) : (
        <SceneErrorBoundary
          onError={() => setRenderError(true)}
          fallback={fallbackNode}
        >
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center bg-[#1A1612] font-stamp text-xs tracking-wider text-[#E8DCC2]">
                OPENING CRASH SITE DOSSIER SCENE...
              </div>
            }
          >
            <CrashSceneCanvas
              caseData={caseData}
              sceneMode={sceneMode}
              currentTimeSec={currentTimeSec}
              showGpsTrack={showGpsTrack}
              followDrone={followDrone}
              showVerdictMarkers={showVerdictMarkers}
              selectedSubsystem={selectedSubsystem}
              hoveredSubsystem={hoveredSubsystem}
              inspectedSubsystems={inspectedSubsystems}
              xrayMode={xrayMode}
              qualityMode={qualityMode}
              focusRequest={focusRequest}
              onSelectSubsystem={onSelectSubsystem}
              onHoverSubsystem={handleHoverSubsystem}
              onJumpToTime={onJumpToTime}
              onContextLost={() => setContextLost(true)}
            />
          </Suspense>

          {/* Warm Golden-Hour / Forensic Dusk CSS Vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at center, transparent 58%, rgba(18, 14, 10, 0.58) 100%)',
            }}
          />

          {/* Compact embedded HUD when not in headless full-screen workspace */}
          {!headless && (
            <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-[2px] border border-[#C9B99B]/40 bg-[#1A1612]/90 px-2.5 py-1 text-[11px] text-[#E8DCC2] backdrop-blur-xs">
                {sceneMode === 'replay' ? (
                  <span className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[#D9A441]">
                      <span className="h-2 w-2 rounded-full bg-[#D9A441]" />
                      True IMU
                    </span>
                    {showGpsTrack && (
                      <span
                        className={`inline-flex items-center gap-1.5 ${
                          showVerdictMarkers ? 'text-[#E4572E]' : 'text-[#89A8C4]'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            showVerdictMarkers ? 'bg-[#E4572E]' : 'bg-[#4C6E8A]'
                          }`}
                        />
                        GPS Track
                      </span>
                    )}
                  </span>
                ) : activeMeta && mappedPanel ? (
                  <>
                    <span className="text-[#D9A441]">{activeMeta.name}</span> →{' '}
                    {mappedPanel.shortLabel}
                  </>
                ) : (
                  <>Click any drone part to inspect · Drag to orbit · Scroll to zoom</>
                )}
              </span>
              <span className="rounded-[2px] border border-[#C9B99B]/40 bg-[#1A1612]/90 px-2 py-1 font-mono text-[10px] tabular-nums text-[#E8DCC2]/85 backdrop-blur-xs">
                {sceneMode === 'replay'
                  ? `t = ${currentTimeSec.toFixed(1)}s · ${followDrone ? 'FOLLOW' : 'OVERVIEW'}`
                  : xrayMode
                    ? 'X-RAY ON'
                    : 'HULL OPAQUE'}
              </span>
            </div>
          )}
        </SceneErrorBoundary>
      )}
    </div>
  );

  if (headless) {
    return (
      <div
        aria-label={sceneMode === 'replay' ? '3D Flight Replay Viewport' : '3D Wreckage Inspection Viewport'}
        className="relative h-full w-full overflow-hidden bg-[#1A1612]"
      >
        {viewportBody}
      </div>
    );
  }

  return (
    <section
      aria-label={sceneMode === 'replay' ? '3D Flight Replay Viewport' : '3D Wreckage Inspection Viewport'}
      className="overflow-hidden rounded-[2px] border border-[#C9B99B]/40 bg-[#1A1612]"
    >
      {/* Compact Toolbar for Embedded Scene (e.g. ResultScreen) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C9B99B]/25 bg-[#231D17] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {!lockedReplayMode && onSceneModeChange ? (
            <div
              role="group"
              aria-label="3D Viewport Mode"
              className="inline-flex rounded-[2px] border border-[#C9B99B]/30 bg-[#1A1612] p-0.5"
            >
              <button
                type="button"
                onClick={() => onSceneModeChange('wreckage')}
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
                onClick={() => onSceneModeChange('replay')}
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
          ) : (
            <div className="flex items-center gap-1.5">
              <Route className="h-4 w-4 text-[#D9A441]" />
              <h2 className="font-stamp text-xs tracking-wider text-[#E8DCC2] uppercase">
                3D Flight Reconstruction
              </h2>
            </div>
          )}

          {sceneMode === 'wreckage' && activeMeta && mappedPanel && (
            <span className="hidden rounded-[2px] border border-[#C9B99B]/30 bg-[#1A1612] px-2 py-0.5 text-[11px] text-[#D9A441] sm:inline-flex">
              {hoveredSubsystem ? 'Hover' : 'Focused'}: {activeMeta.name} → {mappedPanel.shortLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sceneMode === 'wreckage' ? (
            <button
              type="button"
              disabled={show2D || collapsed}
              onClick={() => updateXrayMode((prev) => !prev)}
              aria-pressed={xrayMode}
              title="Toggle X-Ray chassis transparency (Shortcut: X)"
              className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium transition-colors ${
                xrayMode && !show2D
                  ? 'border-[#D9A441] bg-[#D9A441]/20 text-[#D9A441]'
                  : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:border-[#D9A441]/60 hover:text-[#E8DCC2]'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <Eye className="h-3 w-3" />
              X-Ray (X)
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={collapsed}
                onClick={() => updateShowGpsTrack((prev) => !prev)}
                aria-pressed={showGpsTrack}
                className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
                  showGpsTrack
                    ? 'border-[#D9A441] bg-[#D9A441]/20 text-[#D9A441]'
                    : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:text-[#E8DCC2]'
                } disabled:opacity-45`}
              >
                <Navigation className="h-3 w-3" />
                GPS Track
              </button>
              <button
                type="button"
                disabled={show2D || collapsed}
                onClick={() => updateFollowDrone((prev) => !prev)}
                aria-pressed={followDrone}
                className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
                  followDrone && !show2D
                    ? 'border-[#D9A441] bg-[#D9A441]/20 text-[#D9A441]'
                    : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:text-[#E8DCC2]'
                } disabled:cursor-not-allowed disabled:opacity-45`}
              >
                <Crosshair className="h-3 w-3" />
                Follow
              </button>
            </>
          )}

          <button
            type="button"
            disabled={show2D || collapsed}
            onClick={() =>
              updateQualityMode((prev) => (prev === 'high' ? 'low' : 'high'))
            }
            aria-pressed={qualityMode === 'high'}
            title="Toggle dynamic 3D shadows and resolution"
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
              qualityMode === 'high' && !show2D
                ? 'border-[#D9A441]/60 bg-[#D9A441]/10 text-[#E8DCC2]'
                : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:text-[#E8DCC2]'
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <Sun className="h-3 w-3" />
            Shadows: {qualityMode === 'high' ? 'High' : 'Low'}
          </button>

          <button
            type="button"
            disabled={show2D || collapsed}
            onClick={handleResetCamera}
            title="Reset 3D camera overview (Shortcut: R)"
            className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B]/30 bg-[#1A1612] px-2 py-1 text-[11px] font-medium text-[#C9B99B] hover:border-[#D9A441]/60 hover:text-[#E8DCC2] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3 w-3" />
            Reset (R)
          </button>

          <button
            type="button"
            onClick={() => updateForce2DOnly((prev) => !prev)}
            aria-pressed={force2DOnly}
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 text-[11px] font-medium ${
              force2DOnly
                ? 'border-[#D9A441] bg-[#D9A441]/20 text-[#D9A441]'
                : 'border-[#C9B99B]/30 bg-[#1A1612] text-[#C9B99B] hover:border-[#D9A441]/60 hover:text-[#E8DCC2]'
            }`}
          >
            <Layers className="h-3 w-3" />
            {force2DOnly ? '3D View' : '2D Only'}
          </button>

          {!lockedReplayMode && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand crash viewport' : 'Collapse crash viewport'}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B]/30 bg-[#1A1612] px-2 py-1 text-[11px] text-[#C9B99B] hover:text-[#E8DCC2]"
            >
              {collapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Show
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Hide
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {!collapsed && viewportBody}
    </section>
  );
}
