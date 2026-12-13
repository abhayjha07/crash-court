import { useMemo } from 'react';
import type { CaseData, ComponentId, CrashSitePose } from '../../domain/types';
import { buildPostVerdictMarkers, interpolateTelemetryFrame, projectTrajectoryToScene } from '../../domain/replayMath';
import { AnimatedTopoRadar2D } from './AnimatedTopoRadar2D';

interface SubsystemSchematic2DProps {
  crashSitePose: CrashSitePose;
  selectedSubsystem: ComponentId | null;
  hoveredSubsystem: ComponentId | null;
  inspectedSubsystems: ReadonlySet<ComponentId>;
  reasonLabel: string;
  onSelectSubsystem: (id: ComponentId) => void;
  onHoverSubsystem: (id: ComponentId | null) => void;
}

export function SubsystemSchematic2D({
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

export function ReplaySchematic2D({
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
            const sameImpact = markers.some(other => other.kind === 'impact' && other.t === m.t);
            if (m.kind === 'peak' && sameImpact) return null;
            const combined = m.kind === 'impact' && markers.some(other => other.kind === 'peak' && other.t === m.t);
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
                  {combined ? 'PEAK / IMPACT' : m.kind.toUpperCase()} {m.t.toFixed(1)}s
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
