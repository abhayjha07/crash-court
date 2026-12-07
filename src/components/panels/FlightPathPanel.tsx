import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getFrameAtTime } from '../../domain/telemetryBuilder';
import type { ClueDefinition, TelemetryFrame } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';
import { PanelQuestionBanner } from './PanelQuestionBanner';

interface FlightPathPanelProps {
  frames: readonly TelemetryFrame[];
  activeFrame: TelemetryFrame;
  currentTimeSec: number;
  flightDurationSec: number;
  faultOnsetSec: number;
  impactSec: number;
  postVerdictReview: boolean;
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onPinTrigger?: (clue: ClueDefinition, originRect?: DOMRect) => void;
  onJumpToTime: (t: number) => void;
}

export function FlightPathPanel({
  frames,
  activeFrame,
  currentTimeSec,
  flightDurationSec,
  faultOnsetSec,
  impactSec,
  postVerdictReview,
  clues,
  pinnedClueIds,
  onTogglePin,
  onPinTrigger,
  onJumpToTime,
}: FlightPathPanelProps) {
  let minX = 0;
  let maxX = 0;
  let minY = 0;
  let maxY = 0;

  for (const frame of frames) {
    minX = Math.min(minX, frame.truePos[0], frame.gpsPos[0]);
    maxX = Math.max(maxX, frame.truePos[0], frame.gpsPos[0]);
    minY = Math.min(minY, frame.truePos[1], frame.gpsPos[1]);
    maxY = Math.max(maxY, frame.truePos[1], frame.gpsPos[1]);
  }

  const spanX = Math.max(24, maxX - minX + 12);
  const spanY = Math.max(24, maxY - minY + 12);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  const halfSpan = Math.max(spanX, spanY) / 2;

  const svgSize = 280;
  const pad = 26;
  const plotSpan = svgSize - pad * 2;

  const projectX = (x: number) =>
    pad + ((x - (midX - halfSpan)) / (halfSpan * 2)) * plotSpan;
  const projectY = (y: number) =>
    svgSize - pad - ((y - (midY - halfSpan)) / (halfSpan * 2)) * plotSpan;

  const truePathPoints = frames
    .map((f) => `${projectX(f.truePos[0]).toFixed(1)},${projectY(f.truePos[1]).toFixed(1)}`)
    .join(' ');
  const gpsPathPoints = frames
    .map((f) => `${projectX(f.gpsPos[0]).toFixed(1)},${projectY(f.gpsPos[1]).toFixed(1)}`)
    .join(' ');

  const lastFrame = frames[frames.length - 1] ?? activeFrame;
  const onsetFrame = postVerdictReview ? getFrameAtTime(frames, faultOnsetSec) : undefined;
  const altSplitM = Math.abs(activeFrame.gpsAltM - activeFrame.baroAltM);

  const chartData = frames.map((f) => ({
    t: f.t,
    baroAltM: f.baroAltM,
    gpsAltM: f.gpsAltM,
  }));

  return (
    <div className="space-y-3.5 text-[#F2F0EA]">
      <PanelQuestionBanner
        question="Does GPS track match true flight path and barometric altitude?"
        baseline="Normal: GPS & baro altitudes track together (< 2m gap) · Suspicious: tracks split apart mid-flight."
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">TRUE POS (E, N)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E2B753]">
            {activeFrame.truePos[0].toFixed(1)}m, {activeFrame.truePos[1].toFixed(1)}m
          </div>
        </div>
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">GPS POS (E, N)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#5B8FB9]">
            {activeFrame.gpsPos[0].toFixed(1)}m, {activeFrame.gpsPos[1].toFixed(1)}m
          </div>
        </div>
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">BARO ALTITUDE</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F2F0EA]">
            {activeFrame.baroAltM.toFixed(2)} m
          </div>
        </div>
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">GPS ALT / SPLIT</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              altSplitM > 2.5 ? 'text-[#FF4D1A]' : 'text-[#F2F0EA]'
            }`}
          >
            {activeFrame.gpsAltM.toFixed(2)} m ({altSplitM.toFixed(1)}m)
          </div>
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        {/* Top-down 2D ENU Flight Path */}
        <div className="hw-grid border border-[#242930] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
              2D TOP-DOWN TRACK (E / N)
            </h3>
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 text-[#E2B753]">
                <span className="h-2 w-2 bg-[#E2B753]" />
                True IMU
              </span>
              <span className="inline-flex items-center gap-1 text-[#5B8FB9]">
                <span className="h-2 w-2 bg-[#5B8FB9]" />
                GPS Track
              </span>
            </div>
          </div>
          <div className="flex justify-center">
            <svg
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="h-60 w-full max-w-[280px]"
              role="img"
              aria-label="Top-down flight path comparing true IMU track with GPS reported track"
            >
              {[0.25, 0.5, 0.75].map((ratio) => {
                const pos = pad + ratio * plotSpan;
                return (
                  <g key={ratio}>
                    <line
                      x1={pad}
                      y1={pos}
                      x2={svgSize - pad}
                      y2={pos}
                      stroke="#242930"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={pos}
                      y1={pad}
                      x2={pos}
                      y2={svgSize - pad}
                      stroke="#242930"
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              })}

              <rect
                x={pad}
                y={pad}
                width={plotSpan}
                height={plotSpan}
                fill="none"
                stroke="#242930"
              />

              {/* GPS Reported Path */}
              <polyline
                fill="none"
                stroke="#5B8FB9"
                strokeWidth="2"
                strokeDasharray="4 3"
                points={gpsPathPoints}
              />

              {/* True IMU Path */}
              <polyline
                fill="none"
                stroke="#E2B753"
                strokeWidth="2.5"
                points={truePathPoints}
              />

              {/* Post-verdict fault onset marker */}
              {postVerdictReview && onsetFrame && (
                <circle
                  cx={projectX(onsetFrame.truePos[0])}
                  cy={projectY(onsetFrame.truePos[1])}
                  r="6"
                  fill="none"
                  stroke="#FF4D1A"
                  strokeWidth="2"
                />
              )}

              {/* End / Impact marker */}
              <circle
                cx={projectX(lastFrame.truePos[0])}
                cy={projectY(lastFrame.truePos[1])}
                r="5"
                fill={postVerdictReview ? '#EF4444' : '#7A838E'}
                stroke="#0A0B0D"
                strokeWidth="1.5"
              />

              {/* Active time cursor markers */}
              <circle
                cx={projectX(activeFrame.gpsPos[0])}
                cy={projectY(activeFrame.gpsPos[1])}
                r="4.5"
                fill="#5B8FB9"
                stroke="#0A0B0D"
                strokeWidth="1.5"
              />
              <circle
                cx={projectX(activeFrame.truePos[0])}
                cy={projectY(activeFrame.truePos[1])}
                r="5"
                fill="#E2B753"
                stroke="#F2F0EA"
                strokeWidth="1.5"
              />

              <text
                x={svgSize / 2}
                y={15}
                textAnchor="middle"
                fill="#7A838E"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                N (+Y)
              </text>
              <text
                x={svgSize - 6}
                y={svgSize / 2}
                textAnchor="end"
                fill="#7A838E"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                E (+X)
              </text>
              <text
                x={pad}
                y={svgSize - 8}
                fill="#7A838E"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                Grid: ±{Math.round(halfSpan)}m
              </text>
              <text
                x={svgSize - pad}
                y={svgSize - 8}
                textAnchor="end"
                fill={postVerdictReview ? '#EF4444' : '#7A838E'}
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {postVerdictReview
                  ? `Impact ${impactSec.toFixed(1)}s`
                  : `End ${flightDurationSec.toFixed(1)}s`}
              </text>
            </svg>
          </div>
        </div>

        {/* Baro vs GPS Altitude Time Series */}
        <div className="hw-grid border border-[#242930] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
              BARO VS GPS ALTITUDE (M)
            </h3>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#FF4D1A]">
              t = {currentTimeSec.toFixed(1)}s
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid stroke="#1C2128" strokeDasharray="3 3" />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={[0, 'dataMax']}
                  stroke="#242930"
                  tick={{ fontSize: 10, fill: '#7A838E', fontFamily: 'IBM Plex Mono' }}
                  tickFormatter={(v: number) => `${v}s`}
                />
                <YAxis
                  stroke="#242930"
                  tick={{ fontSize: 10, fill: '#7A838E', fontFamily: 'IBM Plex Mono' }}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0D0F12',
                    border: '1px solid #242930',
                    borderRadius: '2px',
                    fontSize: '11px',
                    fontFamily: 'IBM Plex Mono, monospace',
                    color: '#F2F0EA',
                  }}
                  labelFormatter={(label) => `t = ${label}s`}
                />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#F2F0EA' }} />
                {postVerdictReview && (
                  <ReferenceLine
                    x={faultOnsetSec}
                    stroke="#FF4D1A"
                    strokeWidth={1.5}
                    strokeDasharray="4 2"
                    label={{
                      value: 'Onset',
                      fill: '#FF4D1A',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }}
                  />
                )}
                {postVerdictReview && (
                  <ReferenceLine
                    x={impactSec}
                    stroke="#EF4444"
                    strokeWidth={1.5}
                    strokeDasharray="4 2"
                    label={{
                      value: 'Impact',
                      fill: '#EF4444',
                      fontSize: 10,
                      position: 'insideBottomRight',
                    }}
                  />
                )}
                <ReferenceLine
                  x={currentTimeSec}
                  stroke="#FF4D1A"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
                <Line
                  type="monotone"
                  dataKey="baroAltM"
                  name="Baro Alt (m)"
                  stroke="#E2B753"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="gpsAltM"
                  name="GPS Alt (m)"
                  stroke="#5B8FB9"
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <ClueStrip
        clues={clues}
        pinnedClueIds={pinnedClueIds}
        onTogglePin={onTogglePin}
        onPinTrigger={onPinTrigger}
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
