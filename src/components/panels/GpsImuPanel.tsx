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
    <div className="space-y-3.5 text-[#2B2118]">
      <PanelQuestionBanner
        question="Does GPS velocity/position agree with onboard inertial (IMU) readings?"
        baseline="Normal: GPS-IMU gap < 2m & Gyro-Accel delta < 6° · Suspicious: gap > 10m OR gyro delta > 18°."
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            GPS–IMU RESIDUAL
          </div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              residualAlert ? 'text-[#B3261E]' : 'text-[#2B2118]'
            }`}
          >
            {activeFrame.gpsImuResidualM.toFixed(2)} m
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            IMU VELOCITY
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#2B2118]">
            {activeFrame.imuVelMs.toFixed(2)} m/s
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            GPS VELOCITY
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#4C6E8A]">
            {activeFrame.gpsVelMs.toFixed(2)} m/s
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            EKF POS STATUS
          </div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold ${
              residualAlert ? 'text-[#B3261E]' : 'text-[#5E7F5A]'
            }`}
          >
            {residualAlert ? 'INNOVATION HIGH' : 'NOMINAL'}
          </div>
        </div>
      </div>

      {/* GPS-IMU Position Residual Chart */}
      <div className="graph-paper rounded-[2px] border border-[#C9B99B] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
            GPS–IMU Position Residual (m)
          </h3>
          <div className="flex items-center gap-3 font-mono text-[10px] text-[#6B5B4A]">
            <span className="text-[#E4572E]">
              Threshold: {NOMINAL_RESIDUAL_LIMIT_M.toFixed(1)}m
            </span>
            <span className="font-semibold tabular-nums text-[#2B2118]">
              t = {currentTimeSec.toFixed(1)}s
            </span>
          </div>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <defs>
                <linearGradient id="residualInkFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2B2118" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#2B2118" stopOpacity={0.02} />
                </linearGradient>
              </defs>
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
              <ReferenceLine
                y={NOMINAL_RESIDUAL_LIMIT_M}
                stroke="#E4572E"
                strokeDasharray="4 4"
                label={{
                  value: `Limit (${NOMINAL_RESIDUAL_LIMIT_M}m)`,
                  fill: '#E4572E',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              {postVerdictReview && (
                <ReferenceLine
                  x={faultOnsetSec}
                  stroke="#B47B1B"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              {postVerdictReview && (
                <ReferenceLine
                  x={impactSec}
                  stroke="#B3261E"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              <ReferenceLine
                x={currentTimeSec}
                stroke="#E4572E"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <Area
                type="monotone"
                dataKey="gpsImuResidualM"
                name="GPS–IMU Residual (m)"
                stroke="#2B2118"
                strokeWidth={2}
                fill="url(#residualInkFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Gyro vs Accel Attitude Cross-Check */}
      <div className="graph-paper rounded-[2px] border border-[#C9B99B] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
            Gyro vs Accel Attitude Check (°)
          </h3>
          <div className="flex items-center gap-3 font-mono text-[10px]">
            <span className="text-[#6B5B4A]">Nominal ≤ 8°</span>
            <span
              className={`font-semibold tabular-nums ${
                gyroAlert ? 'text-[#B3261E]' : 'text-[#5E7F5A]'
              }`}
            >
              Δ = {activeFrame.gyroAccelDeltaDeg.toFixed(1)}°
            </span>
          </div>
        </div>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <defs>
                <linearGradient id="gyroInkFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#E4572E" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#E4572E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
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
                unit="°"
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
              <ReferenceLine y={8} stroke="#5E7F5A" strokeDasharray="4 4" />
              <ReferenceLine
                y={SENSOR_PRIMARY_GYRO_DELTA_DEG}
                stroke="#B3261E"
                strokeDasharray="4 4"
                label={{
                  value: `Aliasing Split (${SENSOR_PRIMARY_GYRO_DELTA_DEG}°)`,
                  fill: '#B3261E',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              {postVerdictReview && (
                <ReferenceLine
                  x={faultOnsetSec}
                  stroke="#B47B1B"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              {postVerdictReview && (
                <ReferenceLine
                  x={impactSec}
                  stroke="#B3261E"
                  strokeWidth={1.5}
                  strokeDasharray="4 2"
                />
              )}
              <ReferenceLine
                x={currentTimeSec}
                stroke="#E4572E"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <Area
                type="monotone"
                dataKey="gyroAccelDeltaDeg"
                name="Gyro vs Accel Delta (°)"
                stroke="#4C6E8A"
                strokeWidth={2}
                fill="url(#gyroInkFill)"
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
