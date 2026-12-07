import {
  Component,
  type ErrorInfo,
  type ReactNode,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { Box, ChevronDown, ChevronUp, Eye, Layers, RotateCcw } from 'lucide-react';
import {
  OVERVIEW_CAMERA_PRESET,
  getSubsystemCameraPreset,
} from '../../domain/scenePresets';
import { getPanelMeta, getSubsystemMeta } from '../../domain/subsystems';
import type { ComponentId, CrashSitePose } from '../../domain/types';
import { isWebGLAvailable } from '../../lib/webgl';
import type { CameraFocusRequest } from './CameraRig';

const CrashSceneCanvas = lazy(() => import('./CrashSceneCanvas'));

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

          {/* Battery (Lower/Rear Pack) */}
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

interface SceneContainerProps {
  caseId: string;
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  focusSeq: number;
  focusFromExternal: boolean;
  onSelectSubsystem: (id: ComponentId) => void;
}

export function SceneContainer({
  caseId,
  crashSitePose,
  selectedSubsystem,
  inspectedSubsystems,
  focusSeq,
  focusFromExternal,
  onSelectSubsystem,
}: SceneContainerProps) {
  const [webglSupported] = useState<boolean>(() => isWebGLAvailable());
  const [contextLost, setContextLost] = useState(false);
  const [renderError, setRenderError] = useState(false);
  const [force2DOnly, setForce2DOnly] = useState(false);
  const [xrayMode, setXrayMode] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredSubsystem, setHoveredSubsystem] = useState<ComponentId | null>(null);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest>({
    seq: 0,
    preset: OVERVIEW_CAMERA_PRESET,
    applyDroneTilt: false,
  });

  // Reset camera to overview when switching cases
  useEffect(() => {
    setHoveredSubsystem(null);
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: false,
    }));
  }, [caseId]);

  // Smoothly focus camera when subsystem selection comes from external click (Left Column or 3D)
  useEffect(() => {
    if (focusSeq === 0) {
      return;
    }
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: getSubsystemCameraPreset(selectedSubsystem),
      applyDroneTilt: focusFromExternal,
    }));
  }, [focusSeq, selectedSubsystem, focusFromExternal]);

  const handleResetCamera = useCallback(() => {
    setFocusRequest((prev) => ({
      seq: prev.seq + 1,
      preset: OVERVIEW_CAMERA_PRESET,
      applyDroneTilt: false,
    }));
  }, []);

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
      if (key === 'x' && !show2D) {
        setXrayMode((prev) => !prev);
      } else if (key === 'r' && !show2D) {
        handleResetCamera();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show2D, handleResetCamera]);

  const activeDisplayId = hoveredSubsystem ?? selectedSubsystem;
  const activeMeta = getSubsystemMeta(activeDisplayId);
  const mappedPanel = getPanelMeta(activeMeta.defaultPanel);

  const fallbackReason = force2DOnly
    ? '2D Schematic Mode Active — Click any subsystem to inspect.'
    : contextLost
      ? 'WebGL context lost — switched gracefully to 2D Schematic fallback.'
      : renderError
        ? '3D renderer unavailable — switched gracefully to 2D Schematic fallback.'
        : 'WebGL unavailable on this device — 2D Schematic fallback active.';

  const fallbackNode = (
    <SubsystemSchematic2D
      crashSitePose={crashSitePose}
      selectedSubsystem={selectedSubsystem}
      hoveredSubsystem={hoveredSubsystem}
      inspectedSubsystems={inspectedSubsystems}
      reasonLabel={fallbackReason}
      onSelectSubsystem={onSelectSubsystem}
      onHoverSubsystem={setHoveredSubsystem}
    />
  );

  return (
    <section
      aria-label="3D Wreckage Inspection Viewport"
      className="overflow-hidden rounded-lg border border-[#1F2937] bg-[#11161D]"
    >
      {/* Compact Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2937] px-3 py-2">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-[#38BDF8]" />
          <h2 className="text-xs font-semibold tracking-wider text-[#E5E7EB] uppercase">
            Crash Site Inspection
          </h2>
          <span className="hidden rounded border border-[#1F2937] bg-[#0B0F14] px-2 py-0.5 text-[11px] text-[#38BDF8] sm:inline-flex">
            {hoveredSubsystem ? 'Hover' : 'Focused'}: {activeMeta.name} → {mappedPanel.shortLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
        </div>
      </div>

      {!collapsed && (
        <div className="relative h-64 w-full bg-[#0B0F14]">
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
                  crashSitePose={crashSitePose}
                  selectedSubsystem={selectedSubsystem}
                  hoveredSubsystem={hoveredSubsystem}
                  inspectedSubsystems={inspectedSubsystems}
                  xrayMode={xrayMode}
                  focusRequest={focusRequest}
                  onSelectSubsystem={onSelectSubsystem}
                  onHoverSubsystem={setHoveredSubsystem}
                  onContextLost={() => setContextLost(true)}
                />
              </Suspense>

              {/* Lightweight Viewport HUD Overlay */}
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded border border-[#1F2937] bg-[#11161D]/90 px-2 py-1 text-[11px] text-[#E5E7EB] backdrop-blur-xs">
                  {hoveredSubsystem ? (
                    <>
                      <span className="text-[#38BDF8]">{activeMeta.name}</span> →{' '}
                      {mappedPanel.shortLabel}
                    </>
                  ) : (
                    <>Click any drone part to inspect · Drag to orbit · Scroll to zoom</>
                  )}
                </span>
                <span className="rounded border border-[#1F2937] bg-[#11161D]/90 px-2 py-1 font-mono text-[10px] text-[#94A3B8] backdrop-blur-xs">
                  {xrayMode ? 'X-RAY ON' : 'HULL OPAQUE'}
                </span>
              </div>
            </SceneErrorBoundary>
          )}
        </div>
      )}
    </section>
  );
}
