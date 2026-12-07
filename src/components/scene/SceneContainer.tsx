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
  selectedSubsystem: ComponentId;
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
      ? '#38BDF8'
      : inspectedSubsystems.has(id)
        ? '#0ea5e9'
        : '#334155';

  const fillFor = (id: ComponentId) =>
    selectedSubsystem === id
      ? 'rgba(56, 189, 248, 0.2)'
      : hoveredSubsystem === id
        ? 'rgba(56, 189, 248, 0.12)'
        : '#11161D';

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
    <div className="flex h-full flex-col justify-between bg-[#0B0F14] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1F2937] bg-[#11161D] px-3 py-1.5 text-[11px] text-[#94A3B8]">
        <span>{reasonLabel}</span>
        <span className="font-mono text-[#E5E7EB]">
          Site: {crashSitePose.environment} · Pose {crashSitePose.rotationDeg.join('°/')}°
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center py-2">
        <svg
          viewBox="0 0 400 210"
          className="h-44 w-full max-w-[390px]"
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
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <circle
                  cx={m.x}
                  cy={m.y}
                  r="9"
                  fill="#0B0F14"
                  stroke={strokeFor('propellers')}
                  strokeWidth="1.5"
                />
                <text
                  x={m.x}
                  y={m.y + 3}
                  textAnchor="middle"
                  fill="#E5E7EB"
                  fontSize="8"
                  fontFamily="monospace"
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
            rx="6"
            fill="#11161D"
            stroke="#334155"
            strokeWidth="1.5"
          />

          {/* Battery */}
          <g {...interactiveGroupProps('battery', 'Battery & Power')}>
            <rect
              x="174"
              y="112"
              width="52"
              height="26"
              rx="3"
              fill={fillFor('battery')}
              stroke={strokeFor('battery')}
              strokeWidth="1.5"
            />
            <text
              x="200"
              y="128"
              textAnchor="middle"
              fill="#E5E7EB"
              fontSize="8"
              fontFamily="monospace"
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
              rx="3"
              fill={fillFor('flight_controller')}
              stroke={strokeFor('flight_controller')}
              strokeWidth="1.5"
            />
            <text
              x="200"
              y="93"
              textAnchor="middle"
              fill="#E5E7EB"
              fontSize="8"
              fontFamily="monospace"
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
              strokeWidth="1.5"
            />
            <text
              x="200"
              y="47"
              textAnchor="middle"
              fill="#E5E7EB"
              fontSize="8"
              fontFamily="monospace"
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
              rx="3"
              fill={fillFor('telemetry_radio')}
              stroke={strokeFor('telemetry_radio')}
              strokeWidth="1.5"
            />
            <text
              x="145"
              y="108"
              textAnchor="middle"
              fill="#E5E7EB"
              fontSize="7.5"
              fontFamily="monospace"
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

  const gpsColor = showVerdictMarkers ? '#F59E0B' : '#94A3B8';

  return (
    <div className="flex h-full flex-col justify-between bg-[#0B0F14] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1F2937] bg-[#11161D] px-3 py-1.5 text-[11px] text-[#94A3B8]">
        <span>{reasonLabel}</span>
        <span className="font-mono tabular-nums text-[#38BDF8]">
          t = {currentTimeSec.toFixed(1)}s · Alt {interp.baroAltM.toFixed(1)}m · Res{' '}
          {interp.gpsImuResidualM.toFixed(1)}m
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center py-1">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="h-48 w-full max-w-[400px]"
          role="img"
          aria-label="2D top-down flight replay trajectory"
        >
          <rect
            x={padX}
            y={padY}
            width={plotW}
            height={plotH}
            fill="none"
            stroke="#1F2937"
          />

          {/* Ghost Paths */}
          {showGpsTrack && (
            <polyline
              fill="none"
              stroke={gpsColor}
              strokeOpacity="0.25"
              strokeWidth="1.5"
              strokeDasharray="4 3"
              points={gpsPathAll}
            />
          )}
          <polyline
            fill="none"
            stroke="#38BDF8"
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
            stroke="#38BDF8"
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
              stroke="#F59E0B"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
          )}

          {/* Post-Verdict Markers */}
          {markers.map((m) => {
            const frameAtM = interpolateTelemetryFrame(caseData.frames, m.t);
            const mx = px(frameAtM.truePos[0]);
            const my = py(frameAtM.truePos[1]);
            const color = m.tone === 'red' ? '#EF4444' : '#F59E0B';
            return (
              <g
                key={m.id}
                onClick={() => onJumpToTime(m.t)}
                className="cursor-pointer"
              >
                <circle cx={mx} cy={my} r="5" fill={color} stroke="#0B0F14" strokeWidth="1.5" />
                <text
                  x={mx + 7}
                  y={my + (m.kind === 'peak' ? -6 : 3)}
                  fill={color}
                  fontSize="8.5"
                  fontFamily="monospace"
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
              stroke="#0B0F14"
              strokeWidth="1"
            />
          )}

          {/* Active Drone Dot */}
          <circle
            cx={px(interp.truePos[0])}
            cy={py(interp.truePos[1])}
            r="5.5"
            fill="#38BDF8"
            stroke="#E5E7EB"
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
  currentTimeSec: number;
  showVerdictMarkers: boolean;
  selectedSubsystem: ComponentId;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  focusSeq: number;
  focusFromExternal: boolean;
  heightClass?: string;
  onSelectSubsystem: (id: ComponentId) => void;
  onJumpToTime: (t: number) => void;
}

export function SceneContainer({
  caseData,
  sceneMode,
  onSceneModeChange,
  lockedReplayMode = false,
  currentTimeSec,
  showVerdictMarkers,
  selectedSubsystem,
  inspectedSubsystems,
  focusSeq,
  focusFromExternal,
  heightClass = 'h-64',
  onSelectSubsystem,
  onJumpToTime,
}: SceneContainerProps) {
  const [webglSupported] = useState<boolean>(() => isWebGLAvailable());
  const [contextLost, setContextLost] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const [force2DOnly, setForce2DOnly] = useState(false);
  const [xrayMode, setXrayMode] = useState(false);
  const [showGpsTrack, setShowGpsTrack] = useState(true);
  const [followDrone, setFollowDrone] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredSubsystem, setHoveredSubsystem] = useState<ComponentId | null>(null);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest>({
    seq: 0,
    preset: OVERVIEW_CAMERA_PRESET,
    applyDroneTilt: false,
  });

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
    setHoveredSubsystem(null);
    setFollowDrone(false);
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: sceneMode === 'replay' ? replayOverviewPreset : OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: false,
    }));
  }, [caseData.id, sceneMode, replayOverviewPreset]);

  // Smoothly focus subsystem when clicked in wreckage mode
  useEffect(() => {
    if (focusSeq === 0 || sceneMode !== 'wreckage') {
      return;
    }
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: getSubsystemCameraPreset(selectedSubsystem),
      applyDroneTilt: focusFromExternal,
    }));
  }, [focusSeq, sceneMode, selectedSubsystem, focusFromExternal]);

  const handleResetCamera = useCallback(() => {
    setFollowDrone(false);
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: sceneMode === 'replay' ? replayOverviewPreset : OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: false,
    }));
  }, [sceneMode, replayOverviewPreset]);

  const show2D = force2DOnly || !webglSupported || contextLost || renderError;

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
        setXrayMode((prev) => !prev);
      } else if (key === 'r' && !show2D) {
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show2D, sceneMode, handleResetCamera]);

  const activeDisplayId = hoveredSubsystem ?? selectedSubsystem;
  const activeMeta = getSubsystemMeta(activeDisplayId);
  const mappedPanel = getPanelMeta(activeMeta.defaultPanel);

  const fallbackReason = force2DOnly
    ? '2D Mode Active'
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
        onHoverSubsystem={setHoveredSubsystem}
      />
    );

  return (
    <section
      aria-label={sceneMode === 'replay' ? '3D Flight Replay Viewport' : '3D Wreckage Inspection Viewport'}
      className="overflow-hidden rounded-lg border border-[#1F2937] bg-[#11161D]"
    >
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {!lockedReplayMode && onSceneModeChange ? (
            <div
              role="group"
              aria-label="3D Viewport Mode"
              className="inline-flex rounded border border-[#1F2937] bg-[#0B0F14] p-0.5"
            >
              <button
                type="button"
                onClick={() => onSceneModeChange('wreckage')}
                aria-pressed={sceneMode === 'wreckage'}
                className={`inline-flex items-center gap-1 rounded-xs px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  sceneMode === 'wreckage'
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'text-[#94A3B8] hover:text-[#E5E7EB]'
                }`}
              >
                <Box className="h-3 w-3" />
                Crash Site
              </button>
              <button
                type="button"
                onClick={() => onSceneModeChange('replay')}
                aria-pressed={sceneMode === 'replay'}
                className={`inline-flex items-center gap-1 rounded-xs px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  sceneMode === 'replay'
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'text-[#94A3B8] hover:text-[#E5E7EB]'
                }`}
              >
                <Route className="h-3 w-3" />
                Reconstruct Flight
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Route className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="text-xs font-semibold tracking-wider text-[#E5E7EB] uppercase">
                3D Flight Reconstruction
              </h2>
            </div>
          )}

          {sceneMode === 'wreckage' && (
            <span className="hidden rounded border border-[#1F2937] bg-[#0B0F14] px-2 py-0.5 text-[11px] text-[#38BDF8] sm:inline-flex">
              {hoveredSubsystem ? 'Hover' : 'Focused'}: {activeMeta.name} → {mappedPanel.shortLabel}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sceneMode === 'wreckage' ? (
            <button
              type="button"
              disabled={show2D || collapsed}
              onClick={() => setXrayMode((prev) => !prev)}
              aria-pressed={xrayMode}
              title="Toggle X-Ray chassis transparency (Shortcut: X)"
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                xrayMode && !show2D
                  ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
                  : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]'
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
                onClick={() => setShowGpsTrack((prev) => !prev)}
                aria-pressed={showGpsTrack}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                  showGpsTrack
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                    : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E5E7EB]'
                } disabled:opacity-45`}
              >
                <Navigation className="h-3 w-3" />
                GPS Track
              </button>
              <button
                type="button"
                disabled={show2D || collapsed}
                onClick={() => setFollowDrone((prev) => !prev)}
                aria-pressed={followDrone}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                  followDrone && !show2D
                    ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                    : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E5E7EB]'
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
            onClick={handleResetCamera}
            title="Reset 3D camera overview (Shortcut: R)"
            className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#0B0F14] px-2 py-1 text-[11px] font-medium text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-3 w-3" />
            Reset (R)
          </button>

          <button
            type="button"
            onClick={() => setForce2DOnly((prev) => !prev)}
            aria-pressed={force2DOnly}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
              force2DOnly
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]'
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
              className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#E5E7EB]"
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

      {!collapsed && (
        <div className={`relative w-full bg-[#0B0F14] ${heightClass}`}>
          {show2D ? (
            fallbackNode
          ) : (
            <SceneErrorBoundary
              onError={() => setRenderError(true)}
              fallback={fallbackNode}
            >
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-xs text-[#94A3B8]">
                    Initializing 3D crash inspection scene...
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
                  focusRequest={focusRequest}
                  onSelectSubsystem={onSelectSubsystem}
                  onHoverSubsystem={setHoveredSubsystem}
                  onJumpToTime={onJumpToTime}
                  onContextLost={() => setContextLost(true)}
                />
              </Suspense>

              {/* Lightweight Viewport HUD Overlay */}
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded border border-[#1F2937] bg-[#11161D]/90 px-2 py-1 text-[11px] text-[#E5E7EB] backdrop-blur-xs">
                  {sceneMode === 'replay' ? (
                    <span className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                        <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                        True IMU
                      </span>
                      {showGpsTrack && (
                        <span
                          className={`inline-flex items-center gap-1 ${
                            showVerdictMarkers ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              showVerdictMarkers ? 'bg-[#F59E0B]' : 'bg-[#94A3B8]'
                            }`}
                          />
                          GPS Track
                        </span>
                      )}
                    </span>
                  ) : hoveredSubsystem ? (
                    <>
                      <span className="text-[#38BDF8]">{activeMeta.name}</span> →{' '}
                      {mappedPanel.shortLabel}
                    </>
                  ) : (
                    <>Click any drone part to inspect · Drag to orbit · Scroll to zoom</>
                  )}
                </span>
                <span className="rounded border border-[#1F2937] bg-[#11161D]/90 px-2 py-1 font-mono text-[10px] tabular-nums text-[#94A3B8] backdrop-blur-xs">
                  {sceneMode === 'replay'
                    ? `t = ${currentTimeSec.toFixed(1)}s · ${followDrone ? 'FOLLOW' : 'OVERVIEW'}`
                    : xrayMode
                      ? 'X-RAY ON'
                      : 'HULL OPAQUE'}
                </span>
              </div>
            </SceneErrorBoundary>
          )}
        </div>
      )}
    </section>
  );
}
