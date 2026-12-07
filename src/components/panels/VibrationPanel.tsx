import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import {
  MECH_PRIMARY_FREQ_MAX_HZ,
  MECH_PRIMARY_FREQ_MIN_HZ,
  SENSOR_PRIMARY_ALIAS_MAX_HZ,
  SENSOR_PRIMARY_ALIAS_MIN_HZ,
} from '../../domain/forensicThresholds';
import { MOTOR_SATURATION_THRESHOLD_PCT } from '../../domain/telemetryBuilder';
import type { ClueDefinition, TelemetryFrame, VibrationBin } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';

interface VibrationPanelProps {
  spectrum: readonly VibrationBin[];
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

export function VibrationPanel({
  spectrum,
  activeFrame,
  currentTimeSec,
  faultOnsetSec,
  impactSec,
  postVerdictReview,
  clues,
  pinnedClueIds,
  onTogglePin,
  onJumpToTime,
}: VibrationPanelProps) {
  let peakBin = spectrum[0];
  let aliasBandPeakG = 0;
  let rpmBandPeakG = 0;
  for (const bin of spectrum) {
    if (!peakBin || bin.magnitudeG > peakBin.magnitudeG) {
      peakBin = bin;
    }
    if (
      bin.freqHz >= SENSOR_PRIMARY_ALIAS_MIN_HZ &&
      bin.freqHz <= SENSOR_PRIMARY_ALIAS_MAX_HZ &&
      bin.magnitudeG > aliasBandPeakG
    ) {
      aliasBandPeakG = bin.magnitudeG;
    }
    if (
      bin.freqHz >= MECH_PRIMARY_FREQ_MIN_HZ &&
      bin.freqHz <= MECH_PRIMARY_FREQ_MAX_HZ &&
      bin.magnitudeG > rpmBandPeakG
    ) {
      rpmBandPeakG = bin.magnitudeG;
    }
  }

  const saturatedMotors = activeFrame.motorPwm
    .map((pwm, idx) => ({ label: `M${idx + 1}`, pwm }))
    .filter((m) => m.pwm >= MOTOR_SATURATION_THRESHOLD_PCT);

  const spectrumData = spectrum.map((b) => ({
    freqHz: b.freqHz,
    magnitudeG: b.magnitudeG,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">VIBRATION RMS (t)</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              activeFrame.vibrationRmsG > 0.5 ? 'text-[#EF4444]' : 'text-[#38BDF8]'
            }`}
          >
            {activeFrame.vibrationRmsG.toFixed(3)} g
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">FFT PEAK FREQ</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              (peakBin?.magnitudeG ?? 0) > 0.4 ? 'text-[#EF4444]' : 'text-[#E5E7EB]'
            }`}
          >
            {peakBin ? `${peakBin.freqHz} Hz (${peakBin.magnitudeG.toFixed(2)}g)` : '—'}
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">ATTITUDE (R / P / Y)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E5E7EB]">
            {activeFrame.attitudeDeg[0].toFixed(0)}° / {activeFrame.attitudeDeg[1].toFixed(0)}° /{' '}
            {activeFrame.attitudeDeg[2].toFixed(0)}°
          </div>
        </div>
        <div className="rounded border border-[#1F2937] bg-[#0B0F14] p-2.5">
          <div className="text-[11px] text-[#94A3B8]">PACK VOLTAGE</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#E5E7EB]">
            {activeFrame.batteryV.toFixed(2)} V
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* FFT Spectrum */}
        <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3 lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              Frame Vibration FFT Spectrum (Hz vs g)
            </h3>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tabular-nums text-[#94A3B8]">
              <span className="rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5">
                Control/Aliasing: 8–28 Hz ({aliasBandPeakG.toFixed(2)}g)
              </span>
              <span className="rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5">
                Motor 1x RPM: 115–180 Hz ({rpmBandPeakG.toFixed(2)}g)
              </span>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spectrumData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="freqHz"
                  stroke="#94A3B8"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  tickFormatter={(v: number) => `${v}`}
                />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fontSize: 11, fill: '#94A3B8' }}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#11161D',
                    border: '1px solid #1F2937',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#E5E7EB',
                  }}
                  labelFormatter={(label) => `${label} Hz`}
                />
                <ReferenceLine y={0.4} stroke="#F59E0B" strokeDasharray="4 4" />
                <Bar dataKey="magnitudeG" name="Magnitude (g)" isAnimationActive={false}>
                  {spectrumData.map((entry) => (
                    <Cell
                      key={entry.freqHz}
                      fill={
                        entry.magnitudeG >= 0.75
                          ? '#EF4444'
                          : entry.magnitudeG >= 0.4
                            ? '#F59E0B'
                            : '#38BDF8'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live 4-motor PWM bars at scrubber t */}
        <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              Motor PWM @ {currentTimeSec.toFixed(1)}s
            </h3>
            <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
              Sat ≥ {MOTOR_SATURATION_THRESHOLD_PCT}%
            </span>
          </div>

          <div className="space-y-3">
            {activeFrame.motorPwm.map((pwm, index) => {
              const isSaturated = pwm >= MOTOR_SATURATION_THRESHOLD_PCT;
              const isElevated = pwm >= 75 && !isSaturated;
              return (
                <div key={index} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium text-[#E5E7EB]">
                      M{index + 1}{' '}
                      <span className="text-[11px] text-[#94A3B8]">
                        {index === 0
                          ? '(Front-R)'
                          : index === 1
                            ? '(Front-L)'
                            : index === 2
                              ? '(Rear-R)'
                              : '(Rear-L)'}
                      </span>
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        isSaturated
                          ? 'text-[#EF4444]'
                          : isElevated
                            ? 'text-[#F59E0B]'
                            : 'text-[#38BDF8]'
                      }`}
                    >
                      {pwm.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm bg-[#11161D] ring-1 ring-[#1F2937]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isSaturated
                          ? 'bg-[#EF4444]'
                          : isElevated
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#38BDF8]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, pwm))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {saturatedMotors.length > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded border border-[#EF4444]/50 bg-[#EF4444]/10 p-2 text-xs text-[#EF4444]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Motor saturation on{' '}
                <strong className="font-mono">
                  {saturatedMotors.map((m) => m.label).join(', ')}
                </strong>{' '}
                (≥ {MOTOR_SATURATION_THRESHOLD_PCT}%). Thrust authority exhausted.
              </span>
            </div>
          )}

          {postVerdictReview && (
            <div className="mt-4 space-y-1.5 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2.5 text-[11px]">
              <div className="font-mono font-semibold text-[#F59E0B]">
                POST-VERDICT MARKERS
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onJumpToTime(faultOnsetSec)}
                  className="rounded border border-[#F59E0B]/50 bg-[#0B0F14] px-2 py-0.5 font-mono tabular-nums text-[#F59E0B] hover:bg-[#F59E0B]/20"
                >
                  Onset {faultOnsetSec.toFixed(1)}s
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToTime(impactSec)}
                  className="rounded border border-[#EF4444]/50 bg-[#0B0F14] px-2 py-0.5 font-mono tabular-nums text-[#EF4444] hover:bg-[#EF4444]/20"
                >
                  Impact {impactSec.toFixed(1)}s
                </button>
              </div>
            </div>
          )}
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
