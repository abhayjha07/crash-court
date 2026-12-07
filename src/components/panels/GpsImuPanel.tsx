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
  onJumpToTime,
}: GpsImuPanelProps) {
  const isResidualHigh = activeFrame.gpsImuResidualM > NOMINAL_RESIDUAL_LIMIT_M;
  const velDelta = Math.abs(activeFrame.gpsVelMs - activeFrame.imuVelMs);
  const gyroDelta = activeFrame.gyroAccelDeltaDeg;
  const isGyroDeltaCrit = gyroDelta >= SENSOR_PRIMARY_GYRO_DELTA_DEG;
  const isGyroDeltaWarn = gyroDelta >= 8 && !isGyroDeltaCrit;

  const chartData = frames.map((f) => ({
    t: f.t,
    gpsImuResidualM: f.gpsImuResidualM,
    gyroAccelDeltaDeg: f.gyroAccelDeltaDeg,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">GPS–IMU RESIDUAL</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              activeFrame.gpsImuResidualM > 10
                ? 'text-[#EF4444]'
                : isResidualHigh
                  ? 'text-[#F59E0B]'
                  : 'text-[#38BDF8]'
            }`}
          >
            {activeFrame.gpsImuResidualM.toFixed(2)} m
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">IMU VELOCITY</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E5E7EB]">
            {activeFrame.imuVelMs.toFixed(2)} m/s
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">GPS VELOCITY</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              velDelta > 1.2 ? 'text-[#F59E0B]' : 'text-[#E5E7EB]'
            }`}
          >
            {activeFrame.gpsVelMs.toFixed(2)} m/s
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">EKF POS STATUS</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              isResidualHigh ? 'text-[#EF4444]' : 'text-emerald-400'
            }`}
          >
            {isResidualHigh ? 'DIVERGENT' : 'NOMINAL LOCK'}
          </div>
        </div>
      </div>

      {/* GPS vs IMU Position Residual Chart */}
      <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
            GPS vs IMU Position Residual (m)
          </h3>
          <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
            Nominal Limit: {NOMINAL_RESIDUAL_LIMIT_M.toFixed(1)} m · Cursor: {currentTimeSec.toFixed(1)}s
          </span>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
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
              <ReferenceLine
                y={NOMINAL_RESIDUAL_LIMIT_M}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                label={{
                  value: 'Nominal Limit (2.5m)',
                  fill: '#F59E0B',
                  fontSize: 11,
                  position: 'insideTopLeft',
                }}
              />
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
              <Area
                type="monotone"
                dataKey="gpsImuResidualM"
                name="GPS–IMU Residual (m)"
                stroke="#38BDF8"
                fill="#38BDF8"
                fillOpacity={0.18}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Gyro vs Accel Attitude Consistency Check */}
      <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              Gyro vs Accel Attitude Check (°)
            </h3>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
              Compares integrated MEMS gyro tilt against the accelerometer reference. Sustained{' '}
              <span className="font-mono">≥ 18°</span> split indicates gyro corruption.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                isGyroDeltaCrit
                  ? 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#EF4444]'
                  : isGyroDeltaWarn
                    ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#F59E0B]'
                    : 'border-[#1F2937] bg-[#11161D] text-[#38BDF8]'
              }`}
            >
              Δ {gyroDelta.toFixed(1)}°
            </span>
            <span
              className={`font-mono text-[11px] font-semibold ${
                isGyroDeltaCrit
                  ? 'text-[#EF4444]'
                  : isGyroDeltaWarn
                    ? 'text-[#F59E0B]'
                    : 'text-emerald-400'
              }`}
            >
              {isGyroDeltaCrit ? 'CORRUPTED' : isGyroDeltaWarn ? 'ELEVATED' : 'AGREE'}
            </span>
          </div>
        </div>

        <div className="h-36 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 6, right: 12, left: -12, bottom: 2 }}>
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
                unit="°"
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
              <ReferenceLine
                y={8}
                stroke="#F59E0B"
                strokeDasharray="4 4"
                label={{
                  value: 'Nominal < 8°',
                  fill: '#F59E0B',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              {postVerdictReview && (
                <ReferenceLine
                  x={faultOnsetSec}
                  stroke="#F59E0B"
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
                stroke="#38BDF8"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <Area
                type="monotone"
                dataKey="gyroAccelDeltaDeg"
                name="Gyro–Accel Delta (°)"
                stroke="#38BDF8"
                fill="#38BDF8"
                fillOpacity={0.14}
                strokeWidth={2}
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
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
