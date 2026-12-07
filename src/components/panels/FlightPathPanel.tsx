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
  onJumpToTime,
}: FlightPathPanelProps) {
  // Compute symmetric bounding box for 2D top-down ENU plot (X=East, Y=North)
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
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">TRUE POS (E, N)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#38BDF8]">
            {activeFrame.truePos[0].toFixed(1)}m, {activeFrame.truePos[1].toFixed(1)}m
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">GPS POS (E, N)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F59E0B]">
            {activeFrame.gpsPos[0].toFixed(1)}m, {activeFrame.gpsPos[1].toFixed(1)}m
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">BARO ALTITUDE</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E5E7EB]">
            {activeFrame.baroAltM.toFixed(2)} m
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">GPS ALT / SPLIT</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              altSplitM > 2.5 ? 'text-[#EF4444]' : 'text-[#E5E7EB]'
            }`}
          >
            {activeFrame.gpsAltM.toFixed(2)} m ({altSplitM.toFixed(1)}m)
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Top-down 2D ENU Flight Path */}
        <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              2D Top-Down Track (East / North)
            </h3>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
                True IMU
              </span>
              <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                GPS Reported
              </span>
            </div>
          </div>
          <div className="flex justify-center">
            <svg
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="h-64 w-full max-w-[290px]"
              role="img"
              aria-label="Top-down flight path comparing true IMU track with GPS reported track"
            >
              {/* Grid lines */}
              {[0.25, 0.5, 0.75].map((ratio) => {
                const pos = pad + ratio * plotSpan;
                return (
                  <g key={ratio}>
                    <line
                      x1={pad}
                      y1={pos}
                      x2={svgSize - pad}
                      y2={pos}
                      stroke="#1F2937"
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={pos}
                      y1={pad}
                      x2={pos}
                      y2={svgSize - pad}
                      stroke="#1F2937"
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
                stroke="#1F2937"
              />

              {/* GPS Reported Path */}
              <polyline
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="4 3"
                points={gpsPathPoints}
              />

              {/* True IMU Path */}
              <polyline
                fill="none"
                stroke="#38BDF8"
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
                  stroke="#F59E0B"
                  strokeWidth="2"
                />
              )}

              {/* End / Impact marker */}
              <circle
                cx={projectX(lastFrame.truePos[0])}
                cy={projectY(lastFrame.truePos[1])}
                r="5"
                fill={postVerdictReview ? '#EF4444' : '#64748B'}
                stroke="#0B0F14"
                strokeWidth="1.5"
              />

              {/* Active time cursor markers */}
              <circle
                cx={projectX(activeFrame.gpsPos[0])}
                cy={projectY(activeFrame.gpsPos[1])}
                r="4.5"
                fill="#F59E0B"
                stroke="#0B0F14"
                strokeWidth="1.5"
              />
              <circle
                cx={projectX(activeFrame.truePos[0])}
                cy={projectY(activeFrame.truePos[1])}
                r="5"
                fill="#38BDF8"
                stroke="#E5E7EB"
                strokeWidth="1.5"
              />

              {/* Compass & labels */}
              <text
                x={svgSize / 2}
                y={15}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="monospace"
              >
                N (+Y)
              </text>
              <text
                x={svgSize - 6}
                y={svgSize / 2}
                textAnchor="end"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="monospace"
              >
                E (+X)
              </text>
              <text
                x={pad}
                y={svgSize - 8}
                fill="#94A3B8"
                fontSize="10"
                fontFamily="monospace"
              >
                Grid: ±{Math.round(halfSpan)}m
              </text>
              <text
                x={svgSize - pad}
                y={svgSize - 8}
                textAnchor="end"
                fill={postVerdictReview ? '#EF4444' : '#94A3B8'}
                fontSize="10"
                fontFamily="monospace"
              >
                {postVerdictReview
                  ? `Impact ${impactSec.toFixed(1)}s`
                  : `End ${flightDurationSec.toFixed(1)}s`}
              </text>
            </svg>
          </div>
        </div>

        {/* Baro vs GPS Altitude Time Series */}
        <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              Barometric vs GPS Altitude (m)
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-[#38BDF8]">
              t = {currentTimeSec.toFixed(1)}s
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" />
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={[0, 'dataMax']}
                  stroke="#94A3B8"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  tickFormatter={(v: number) => `${v}s`}
                />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  unit="m"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#11161D',
                    border: '1px solid #1F2937',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#E5E7EB',
                  }}
                  labelFormatter={(label) => `t = ${label}s`}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {postVerdictReview && (
                  <ReferenceLine
                    x={faultOnsetSec}
                    stroke="#F59E0B"
                    strokeWidth={1.5}
                    strokeDasharray="4 2"
                    label={{
                      value: 'Onset',
                      fill: '#F59E0B',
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
                  stroke="#38BDF8"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                />
                <Line
                  type="monotone"
                  dataKey="baroAltM"
                  name="Baro Alt (m)"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="gpsAltM"
                  name="GPS Alt (m)"
                  stroke="#F59E0B"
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
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
