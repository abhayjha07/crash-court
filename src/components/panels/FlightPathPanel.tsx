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
    <div className="space-y-3.5 text-[#2B2118]">
      <PanelQuestionBanner
        question="Does GPS track match true flight path and barometric altitude?"
        baseline="Normal: GPS & baro altitudes track together (< 2m gap) · Suspicious: tracks split apart mid-flight."
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            TRUE POS (E, N)
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#2B2118]">
            {activeFrame.truePos[0].toFixed(1)}m, {activeFrame.truePos[1].toFixed(1)}m
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            GPS POS (E, N)
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#4C6E8A]">
            {activeFrame.gpsPos[0].toFixed(1)}m, {activeFrame.gpsPos[1].toFixed(1)}m
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            BARO ALTITUDE
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#2B2118]">
            {activeFrame.baroAltM.toFixed(2)} m
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            GPS ALT / SPLIT
          </div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              altSplitM > 2.5 ? 'text-[#B3261E]' : 'text-[#2B2118]'
            }`}
          >
            {activeFrame.gpsAltM.toFixed(2)} m ({altSplitM.toFixed(1)}m)
          </div>
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        {/* Top-down 2D ENU Flight Path */}
        <div className="graph-paper rounded-[2px] border border-[#C9B99B] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
              2D Top-Down Track (E / N)
            </h3>
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 text-[#2B2118]">
                <span className="h-2 w-2 rounded-full bg-[#2B2118]" />
                True IMU
              </span>
              <span className="inline-flex items-center gap-1 text-[#4C6E8A]">
                <span className="h-2 w-2 rounded-full bg-[#4C6E8A]" />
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
                      stroke="#D8CBB0"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={pos}
                      y1={pad}
                      x2={pos}
                      y2={svgSize - pad}
                      stroke="#D8CBB0"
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
                stroke="#C9B99B"
              />

              {/* GPS Reported Path */}
              <polyline
                fill="none"
                stroke="#4C6E8A"
                strokeWidth="2"
                strokeDasharray="4 3"
                points={gpsPathPoints}
              />

              {/* True IMU Path */}
              <polyline
                fill="none"
                stroke="#2B2118"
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
                  stroke="#B47B1B"
                  strokeWidth="2"
                />
              )}

              {/* End / Impact marker */}
              <circle
                cx={projectX(lastFrame.truePos[0])}
                cy={projectY(lastFrame.truePos[1])}
                r="5"
                fill={postVerdictReview ? '#B3261E' : '#6B5B4A'}
                stroke="#F2E9D5"
                strokeWidth="1.5"
              />

              {/* Active time cursor markers */}
              <circle
                cx={projectX(activeFrame.gpsPos[0])}
                cy={projectY(activeFrame.gpsPos[1])}
                r="4.5"
                fill="#4C6E8A"
                stroke="#F2E9D5"
                strokeWidth="1.5"
              />
              <circle
                cx={projectX(activeFrame.truePos[0])}
                cy={projectY(activeFrame.truePos[1])}
                r="5"
                fill="#D9A441"
                stroke="#2B2118"
                strokeWidth="1.5"
              />

              {/* Compass & labels */}
              <text
                x={svgSize / 2}
                y={15}
                textAnchor="middle"
                fill="#6B5B4A"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                N (+Y)
              </text>
              <text
                x={svgSize - 6}
                y={svgSize / 2}
                textAnchor="end"
                fill="#6B5B4A"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                E (+X)
              </text>
              <text
                x={pad}
                y={svgSize - 8}
                fill="#6B5B4A"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                Grid: ±{Math.round(halfSpan)}m
              </text>
              <text
                x={svgSize - pad}
                y={svgSize - 8}
                textAnchor="end"
                fill={postVerdictReview ? '#B3261E' : '#6B5B4A'}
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
        <div className="graph-paper rounded-[2px] border border-[#C9B99B] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
              Baro vs GPS Altitude (m)
            </h3>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[#E4572E]">
              t = {currentTimeSec.toFixed(1)}s
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid stroke="#D8CBB0" strokeDasharray="3 3" />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={[0, 'dataMax']}
                  stroke="#6B5B4A"
                  tick={{ fontSize: 11, fill: '#2B2118', fontFamily: 'IBM Plex Mono' }}
                  tickFormatter={(v: number) => `${v}s`}
                />
                <YAxis
                  stroke="#6B5B4A"
                  tick={{ fontSize: 11, fill: '#2B2118', fontFamily: 'IBM Plex Mono' }}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1A1612',
                    border: '1px solid #D9A441',
                    borderRadius: '2px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono, monospace',
                    color: '#E8DCC2',
                  }}
                  labelFormatter={(label) => `t = ${label}s`}
                />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#2B2118' }} />
                {postVerdictReview && (
                  <ReferenceLine
                    x={faultOnsetSec}
                    stroke="#B47B1B"
                    strokeWidth={1.5}
                    strokeDasharray="4 2"
                    label={{
                      value: 'Onset',
                      fill: '#B47B1B',
                      fontSize: 10,
                      position: 'insideTopRight',
                    }}
                  />
                )}
                {postVerdictReview && (
                  <ReferenceLine
                    x={impactSec}
                    stroke="#B3261E"
                    strokeWidth={1.5}
                    strokeDasharray="4 2"
                    label={{
                      value: 'Impact',
                      fill: '#B3261E',
                      fontSize: 10,
                      position: 'insideBottomRight',
                    }}
                  />
                )}
                <ReferenceLine
                  x={currentTimeSec}
                  stroke="#E4572E"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
                <Line
                  type="monotone"
                  dataKey="baroAltM"
                  name="Baro Alt (m)"
                  stroke="#2B2118"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="gpsAltM"
                  name="GPS Alt (m)"
                  stroke="#4C6E8A"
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
