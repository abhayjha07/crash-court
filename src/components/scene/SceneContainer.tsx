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
import { AnimatedTopoRadar2D } from './AnimatedTopoRadar2D';
import type { CameraFocusRequest } from './CameraRig';

const CrashSceneCanvas = lazy(() => import('./CrashSceneCanvas'));

export type SceneViewMode = 'attract' | 'wreckage' | 'replay';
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
      ? '#E2B753'
      : inspectedSubsystems.has(id)
        ? '#3FB950'
        : '#FF4D1A';

  const fillFor = (id: ComponentId) =>
    selectedSubsystem === id
      ? 'rgba(226, 183, 83, 0.24)'
      : hoveredSubsystem === id
        ? 'rgba(255, 77, 26, 0.2)'
        : inspectedSubsystems.has(id)
          ? 'rgba(63, 185, 80, 0.14)'
          : 'rgba(13, 15, 18, 0.85)';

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
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-[#0A0B0D] p-4 text-[#F2F0EA]">
      <AnimatedTopoRadar2D className="absolute inset-0 opacity-65" />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border border-[#242930] bg-[#0D0F12]/85 px-3 py-1.5 font-mono text-[11px] backdrop-blur-md">
        <span className="text-[#7A838E] uppercase">{reasonLabel}</span>
        <span className="text-[#E2B753]">
          SITE: {crashSitePose.environment} · POSE {crashSitePose.rotationDeg.join('°/')}°
        </span>
      </div>

      <div className="relative z-10 flex flex-1 items-center justify-center py-2">
        <svg
          viewBox="0 0 400 210"
          className="h-52 w-full max-w-[440px]"
          role="img"
          aria-label="Interactive 2D drone subsystem schematic"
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
                  fill="#0A0B0D"
                  stroke={strokeFor('propellers')}
                  strokeWidth="1.5"
                />
                <text
                  x={m.x}
                  y={m.y + 3}
                  textAnchor="middle"
                  fill="#F2F0EA"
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
            fill="rgba(13, 15, 18, 0.9)"
            stroke="#242930"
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
              fill="#F2F0EA"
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
              fill="#F2F0EA"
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
              fill="#F2F0EA"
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
              fill="#F2F0EA"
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

  const gpsColor = showVerdictMarkers ? '#FF4D1A' : '#5B8FB9';

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-[#0A0B0D] p-4 text-[#F2F0EA]">
      <AnimatedTopoRadar2D className="absolute inset-0 opacity-45" />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border border-[#242930] bg-[#0D0F12]/85 px-3 py-1.5 font-mono text-[11px] backdrop-blur-md">
        <span className="text-[#7A838E] uppercase">{reasonLabel}</span>
        <span className="tabular-nums text-[#E2B753]">
          t = {currentTimeSec.toFixed(1)}s · ALT {interp.baroAltM.toFixed(1)}m · RES{' '}
          {interp.gpsImuResidualM.toFixed(1)}m
        </span>
      </div>

      <div className="relative z-10 flex flex-1 items-center justify-center py-1">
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
            fill="rgba(13, 15, 18, 0.72)"
            stroke="#242930"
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
            stroke="#E2B753"
            strokeOpacity="0.28"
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
            stroke="#E2B753"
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
              stroke="#FF4D1A"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          )}

          {/* Post-Verdict Markers */}
          {markers.map((m) => {
            const frameAtM = interpolateTelemetryFrame(caseData.frames, m.t);
            const mx = px(frameAtM.truePos[0]);
            const my = py(frameAtM.truePos[1]);
            const color = m.tone === 'red' ? '#EF4444' : '#FF4D1A';
            return (
              <g
                key={m.id}
                onClick={() => onJumpToTime(m.t)}
                className="cursor-pointer"
              >
                <circle cx={mx} cy={my} r="5" fill={color} stroke="#0A0B0D" strokeWidth="1.5" />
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
              stroke="#0A0B0D"
              strokeWidth="1"
            />
          )}

          {/* Active Drone Dot */}
          <circle
            cx={px(interp.truePos[0])}
            cy={py(interp.truePos[1])}
            r="5.5"
            fill="#E2B753"
            stroke="#F2F0EA"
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
  previewIndex?: number;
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
  onYawChange?: (yawDeg: number) => void;
  onSelectSubsystem: (id: ComponentId) => void;
  onJumpToTime: (t: number) => void;
}

export function SceneContainer({
  caseData,
  sceneMode,
  previewIndex = 0,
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
  onYawChange,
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

  // Reset camera smoothly when entering wreckage or replay (avoid snapping during attract hover)
  useEffect(() => {
    handleHoverSubsystem(null);
    updateFollowDrone(false);
    if (sceneMode === 'attract') {
      return;
    }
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
    if (sceneMode === 'attract') {
      return;
    }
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

  // Gentle 2D compass drift when WebGL is disabled so Heading Tape remains alive
  useEffect(() => {
    if (!show2D || !onYawChange) {
      return;
    }
    let deg = 0;
    const id = window.setInterval(() => {
      deg = (deg + 0.35) % 360;
      onYawChange(deg);
    }, 50);
    return () => window.clearInterval(id);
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
        <SceneErrorBoundary
          onError={() => setRenderError(true)}
          fallback={fallbackNode}
        >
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
                  {sceneMode === 'replay' ? (
                    <span className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[#E2B753]">
                        <span className="h-2 w-2 bg-[#E2B753]" />
                        TRUE IMU
                      </span>
                      {showGpsTrack && (
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            showVerdictMarkers ? 'text-[#FF4D1A]' : 'text-[#5B8FB9]'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 ${
                              showVerdictMarkers ? 'bg-[#FF4D1A]' : 'bg-[#5B8FB9]'
                            }`}
                          />
                          GPS TRACK
                        </span>
                      )}
                    </span>
                  ) : activeMeta && mappedPanel ? (
                    <>
                      <span className="text-[#E2B753]">{activeMeta.name}</span> →{' '}
                      {mappedPanel.shortLabel}
                    </>
                  ) : (
                    <>CLICK PART TO INSPECT · DRAG TO ORBIT</>
                  )}
                </span>
                <span className="hw-glass rounded-[2px] border px-2 py-1 font-mono text-[10px] tabular-nums text-[#7A838E]">
                  {sceneMode === 'replay'
                    ? `t = ${currentTimeSec.toFixed(1)}s · ${followDrone ? 'FOLLOW' : 'OVERVIEW'}`
                    : xrayMode
                      ? 'X-RAY ON'
                      : 'HULL OPAQUE'}
                </span>
              </div>
            </>
          )}
        </SceneErrorBoundary>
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
      aria-label={sceneMode === 'replay' ? '3D Flight Replay Viewport' : '3D Wreckage Inspection Viewport'}
      className="overflow-hidden rounded-[2px] border border-[#242930] bg-[#0D0F12]"
    >
      {/* Compact Industrial Hardware Toolbar for Embedded Scene (ResultScreen) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242930] bg-[#0D0F12] px-3 py-2 font-mono">
        <div className="flex flex-wrap items-center gap-2">
          {!lockedReplayMode && onSceneModeChange ? (
            <div
              role="group"
              aria-label="3D Viewport Mode"
              className="inline-flex border border-[#242930] bg-[#0A0B0D] p-0.5"
            >
              <button
                type="button"
                onClick={() => onSceneModeChange('wreckage')}
                aria-pressed={sceneMode === 'wreckage'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  sceneMode === 'wreckage'
                    ? 'bg-[#FF4D1A]/20 text-[#FF4D1A]'
                    : 'text-[#7A838E] hover:text-[#F2F0EA]'
                }`}
              >
                <Box className="h-3 w-3" />
                WRECK
              </button>
              <button
                type="button"
                onClick={() => onSceneModeChange('replay')}
                aria-pressed={sceneMode === 'replay'}
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  sceneMode === 'replay'
                    ? 'bg-[#FF4D1A]/20 text-[#FF4D1A]'
                    : 'text-[#7A838E] hover:text-[#F2F0EA]'
                }`}
              >
                <Route className="h-3 w-3" />
                REPLAY
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Route className="h-3.5 w-3.5 text-[#E2B753]" />
              <h2 className="text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
                3D FLIGHT RECONSTRUCTION
              </h2>
            </div>
          )}

          {sceneMode === 'wreckage' && activeMeta && mappedPanel && (
            <span className="hidden border border-[#242930] bg-[#0A0B0D] px-2 py-0.5 text-[11px] text-[#E2B753] sm:inline-flex">
              {activeMeta.shortName} → {mappedPanel.shortLabel}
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
              className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium transition-colors ${
                xrayMode && !show2D
                  ? 'border-[#E2B753] bg-[#E2B753]/15 text-[#E2B753]'
                  : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E] hover:border-[#7A838E] hover:text-[#F2F0EA]'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <Eye className="h-3 w-3" />
              X-RAY
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={collapsed}
                onClick={() => updateShowGpsTrack((prev) => !prev)}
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
                disabled={show2D || collapsed}
                onClick={() => updateFollowDrone((prev) => !prev)}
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
            </>
          )}

          <button
            type="button"
            disabled={show2D || collapsed}
            onClick={() => updateQualityMode((prev) => (prev === 'high' ? 'low' : 'high'))}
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
            disabled={show2D || collapsed}
            onClick={handleResetCamera}
            title="Reset 3D camera overview (Shortcut: R)"
            className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D] px-2 py-1 text-[11px] font-medium text-[#7A838E] hover:border-[#7A838E] hover:text-[#F2F0EA] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3 w-3" />
            RESET
          </button>

          <button
            type="button"
            onClick={() => updateForce2DOnly((prev) => !prev)}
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

          {!lockedReplayMode && (
            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand crash viewport' : 'Collapse crash viewport'}
              className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D] px-2 py-1 text-[11px] text-[#7A838E] hover:text-[#F2F0EA]"
            >
              {collapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  SHOW
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  HIDE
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
