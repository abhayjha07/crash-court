import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SENSOR_PRIMARY_GYRO_DELTA_DEG } from '../../domain/forensicThresholds';
import { NOMINAL_RESIDUAL_LIMIT_M } from '../../domain/telemetryBuilder';
import type { ClueDefinition, TelemetryFrame } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';
import { PanelQuestionBanner } from './PanelQuestionBanner';

interface GpsImuPanelProps {
  frames: readonly TelemetryFrame[];
  activeFrame: TelemetryFrame;
  currentTimeSec: number;
  faultOnsetSec: number;
  impactSec: number;
  postVerdictReview: boolean;
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onPinTrigger?: (clue: ClueDefinition, originRect?: DOMRect) => void;
  onJumpToTime: (t: number) => void;
}

export function GpsImuPanel({
  frames,
  activeFrame,
  currentTimeSec,
  faultOnsetSec,
  impactSec,
  postVerdictReview,
  clues,
  pinnedClueIds,
  onTogglePin,
  onPinTrigger,
  onJumpToTime,
}: GpsImuPanelProps) {
  const residualAlert = activeFrame.gpsImuResidualM >= NOMINAL_RESIDUAL_LIMIT_M;
  const gyroAlert = activeFrame.gyroAccelDeltaDeg >= SENSOR_PRIMARY_GYRO_DELTA_DEG;

  const chartData = frames.map((f) => ({
    t: f.t,
    gpsImuResidualM: f.gpsImuResidualM,
    gyroAccelDeltaDeg: f.gyroAccelDeltaDeg,
  }));

  return (
    <div className="space-y-5 text-[#F2F0EA]">
      <PanelQuestionBanner
        question="Does GPS velocity/position agree with onboard inertial (IMU) readings?"
        baseline="Normal: GPS-IMU gap < 2m & Gyro-Accel delta < 6° · Suspicious: gap > 10m OR gyro delta > 18°."
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="border border-[#141920] bg-[#080A0D] p-3">
          <div className="font-mono text-[10px] text-[#A6B0BC]">GPS–IMU GAP</div>
          <div
            className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
              residualAlert ? 'text-[#FF4D1A]' : 'text-[#E2B753]'
            }`}
          >
            {activeFrame.gpsImuResidualM.toFixed(2)} m
          </div>
        </div>
        <div className="border border-[#141920] bg-[#080A0D] p-3">
          <div className="font-mono text-[10px] text-[#A6B0BC]">IMU VELOCITY</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#E2B753]">
            {activeFrame.imuVelMs.toFixed(2)} m/s
          </div>
        </div>
        <div className="border border-[#141920] bg-[#080A0D] p-3">
          <div className="font-mono text-[10px] text-[#A6B0BC]">GPS VELOCITY</div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#6CA6D9]">
            {activeFrame.gpsVelMs.toFixed(2)} m/s
          </div>
        </div>
        <div className="border border-[#141920] bg-[#080A0D] p-3">
          <div className="font-mono text-[10px] text-[#A6B0BC]">EKF STATUS</div>
          <div
            className={`mt-1 font-mono text-sm font-semibold ${
              residualAlert ? 'text-[#FF4D1A]' : 'text-[#3FB950]'
            }`}
          >
            {residualAlert ? 'DIVERGED' : 'NOMINAL'}
          </div>
        </div>
      </div>

      {/* GPS-IMU Position Residual Chart */}
      <div className="border border-[#141920] bg-[#080A0D] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2630] pb-2">
          <h3 className="font-mono text-xs font-semibold tracking-wider text-[#F2F0EA] uppercase">
            GPS–IMU POSITION RESIDUAL (M)
          </h3>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#E2B753]">
              <span className="h-0.5 w-3.5 bg-[#E2B753]" />
              Residual (m)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#FF4D1A]">
              <span className="h-0.5 w-3.5 border-t border-dashed border-[#FF4D1A]" />
              Limit {NOMINAL_RESIDUAL_LIMIT_M.toFixed(1)}m
            </span>
            <span className="font-semibold tabular-nums text-[#F2F0EA]">
              t = {currentTimeSec.toFixed(1)}s
            </span>
          </div>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -2, bottom: 6 }}>
              <defs>
                <linearGradient id="residualAmberFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E2B753" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#E2B753" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1F2630" strokeDasharray="3 3" />
              <XAxis
                dataKey="t"
                type="number"
                domain={[0, 'dataMax']}
                stroke="#303945"
                tick={{ fontSize: 11, fill: '#A6B0BC', fontFamily: 'IBM Plex Mono' }}
                tickFormatter={(v: number) => `${v}s`}
              />
              <YAxis
                stroke="#303945"
                width={44}
                tick={{ fontSize: 11, fill: '#A6B0BC', fontFamily: 'IBM Plex Mono' }}
                unit="m"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#10141A',
                  border: '1px solid #303945',
                  borderRadius: '2px',
                  fontSize: '12px',
                  fontFamily: 'IBM Plex Mono, monospace',
                  color: '#F2F0EA',
                }}
                labelFormatter={(label) => `t = ${label}s`}
              />
              <ReferenceLine
                y={NOMINAL_RESIDUAL_LIMIT_M}
                stroke="#FF4D1A"
                strokeDasharray="4 4"
                label={{
                  value: `Limit (${NOMINAL_RESIDUAL_LIMIT_M}m)`,
                  fill: '#FF4D1A',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              {postVerdictReview && (
                <ReferenceLine
                  x={faultOnsetSec}
                  stroke="#E2B753"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              {postVerdictReview && (
                <ReferenceLine
                  x={impactSec}
                  stroke="#EF4444"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              <ReferenceLine
                x={currentTimeSec}
                stroke="#FF4D1A"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <Area
                type="monotone"
                dataKey="gpsImuResidualM"
                name="GPS–IMU Residual (m)"
                stroke="#E2B753"
                strokeWidth={2.2}
                fill="url(#residualAmberFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Gyro vs Accel Attitude Cross-Check */}
      <div className="border border-[#141920] bg-[#080A0D] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2630] pb-2">
          <h3 className="font-mono text-xs font-semibold tracking-wider text-[#F2F0EA] uppercase">
            GYRO VS ACCEL ATTITUDE CHECK (°)
          </h3>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#6CA6D9]">
              <span className="h-0.5 w-3.5 bg-[#6CA6D9]" />
              Delta (°)
            </span>
            <span className="text-[#3FB950]">Nominal ≤ 8°</span>
            <span
              className={`font-semibold tabular-nums ${
                gyroAlert ? 'text-[#FF4D1A]' : 'text-[#3FB950]'
              }`}
            >
              Δ = {activeFrame.gyroAccelDeltaDeg.toFixed(1)}°
            </span>
          </div>
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 16, left: -2, bottom: 6 }}>
              <defs>
                <linearGradient id="gyroSteelFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6CA6D9" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#6CA6D9" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#1F2630" strokeDasharray="3 3" />
              <XAxis
                dataKey="t"
                type="number"
                domain={[0, 'dataMax']}
                stroke="#303945"
                tick={{ fontSize: 11, fill: '#A6B0BC', fontFamily: 'IBM Plex Mono' }}
                tickFormatter={(v: number) => `${v}s`}
              />
              <YAxis
                stroke="#303945"
                width={44}
                tick={{ fontSize: 11, fill: '#A6B0BC', fontFamily: 'IBM Plex Mono' }}
                unit="°"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#10141A',
                  border: '1px solid #303945',
                  borderRadius: '2px',
                  fontSize: '12px',
                  fontFamily: 'IBM Plex Mono, monospace',
                  color: '#F2F0EA',
                }}
                labelFormatter={(label) => `t = ${label}s`}
              />
              <ReferenceLine y={8} stroke="#3FB950" strokeDasharray="4 4" />
              <ReferenceLine
                y={SENSOR_PRIMARY_GYRO_DELTA_DEG}
                stroke="#FF4D1A"
                strokeDasharray="4 4"
                label={{
                  value: `Aliasing Split (${SENSOR_PRIMARY_GYRO_DELTA_DEG}°)`,
                  fill: '#FF4D1A',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              {postVerdictReview && (
                <ReferenceLine
                  x={faultOnsetSec}
                  stroke="#E2B753"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              {postVerdictReview && (
                <ReferenceLine
                  x={impactSec}
                  stroke="#EF4444"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              <ReferenceLine
                x={currentTimeSec}
                stroke="#FF4D1A"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <Area
                type="monotone"
                dataKey="gyroAccelDeltaDeg"
                name="Gyro vs Accel Delta (°)"
                stroke="#6CA6D9"
                strokeWidth={2.2}
                fill="url(#gyroSteelFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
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
