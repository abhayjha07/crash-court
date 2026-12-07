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
import { PanelQuestionBanner } from './PanelQuestionBanner';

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
  onPinTrigger?: (clue: ClueDefinition, originRect?: DOMRect) => void;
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
  onPinTrigger,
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
    <div className="space-y-3.5 text-[#2B2118]">
      <PanelQuestionBanner
        question="Are the motors running evenly, or do we see abnormal structural or acoustic frequency spikes?"
        baseline="Normal: spectrum < 0.4g & balanced motors · Suspicious: sharp 115–180 Hz peak + 100% motor OR 8–28 Hz aliased spike."
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            VIBRATION RMS (t)
          </div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              activeFrame.vibrationRmsG > 0.5 ? 'text-[#B3261E]' : 'text-[#2B2118]'
            }`}
          >
            {activeFrame.vibrationRmsG.toFixed(3)} g
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            FFT PEAK FREQ
          </div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              (peakBin?.magnitudeG ?? 0) > 0.4 ? 'text-[#B3261E]' : 'text-[#2B2118]'
            }`}
          >
            {peakBin ? `${peakBin.freqHz} Hz (${peakBin.magnitudeG.toFixed(2)}g)` : '—'}
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            ATTITUDE (R / P / Y)
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#2B2118]">
            {activeFrame.attitudeDeg[0].toFixed(0)}° / {activeFrame.attitudeDeg[1].toFixed(0)}° /{' '}
            {activeFrame.attitudeDeg[2].toFixed(0)}°
          </div>
        </div>
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5">
          <div className="font-mono text-[10px] font-medium text-[#6B5B4A]">
            PACK VOLTAGE
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#2B2118]">
            {activeFrame.batteryV.toFixed(2)} V
          </div>
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-3">
        {/* FFT Spectrum */}
        <div className="graph-paper rounded-[2px] border border-[#C9B99B] p-3 lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
              Frame Vibration FFT Spectrum (Hz vs g)
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] tabular-nums text-[#6B5B4A]">
              <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5">
                Control/Alias: 8–28 Hz ({aliasBandPeakG.toFixed(2)}g)
              </span>
              <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5">
                Motor 1x RPM: 115–180 Hz ({rpmBandPeakG.toFixed(2)}g)
              </span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spectrumData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                <CartesianGrid stroke="#D8CBB0" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="freqHz"
                  stroke="#6B5B4A"
                  tick={{ fontSize: 11, fill: '#2B2118', fontFamily: 'IBM Plex Mono' }}
                  tickFormatter={(v: number) => `${v}`}
                />
                <YAxis
                  stroke="#6B5B4A"
                  tick={{ fontSize: 11, fill: '#2B2118', fontFamily: 'IBM Plex Mono' }}
                  domain={[0, 'auto']}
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
                  labelFormatter={(label) => `${label} Hz`}
                />
                <ReferenceLine y={0.4} stroke="#E4572E" strokeDasharray="4 4" />
                <Bar dataKey="magnitudeG" name="Magnitude (g)" isAnimationActive={false}>
                  {spectrumData.map((entry) => (
                    <Cell
                      key={entry.freqHz}
                      fill={
                        entry.magnitudeG >= 0.75
                          ? '#B3261E'
                          : entry.magnitudeG >= 0.4
                            ? '#D9A441'
                            : '#4C6E8A'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live 4-motor PWM bars at scrubber t */}
        <div className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
              Motor PWM @ {currentTimeSec.toFixed(1)}s
            </h3>
            <span className="font-mono text-[10px] tabular-nums text-[#6B5B4A]">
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
                    <span className="font-mono font-semibold text-[#2B2118]">
                      M{index + 1}{' '}
                      <span className="text-[11px] font-normal text-[#6B5B4A]">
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
                          ? 'text-[#B3261E]'
                          : isElevated
                            ? 'text-[#B47B1B]'
                            : 'text-[#2B2118]'
                      }`}
                    >
                      {pwm.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isSaturated
                          ? 'bg-[#B3261E]'
                          : isElevated
                            ? 'bg-[#D9A441]'
                            : 'bg-[#5E7F5A]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, pwm))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {saturatedMotors.length > 0 && (
            <div className="mt-4 flex items-start gap-2 rounded-[2px] border border-[#B3261E] bg-[#B3261E]/10 p-2 text-xs text-[#B3261E]">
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
            <div className="mt-4 space-y-1.5 rounded-[2px] border border-[#B47B1B] bg-[#D9A441]/15 p-2.5 text-[11px]">
              <div className="font-stamp font-semibold text-[#2B2118]">
                POST-VERDICT MARKERS
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onJumpToTime(faultOnsetSec)}
                  className="rounded-[2px] border border-[#B47B1B] bg-[#F2E9D5] px-2 py-0.5 font-mono tabular-nums text-[#2B2118] hover:bg-[#D9A441]/30"
                >
                  Onset {faultOnsetSec.toFixed(1)}s
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToTime(impactSec)}
                  className="rounded-[2px] border border-[#B3261E] bg-[#F2E9D5] px-2 py-0.5 font-mono tabular-nums text-[#B3261E] hover:bg-[#B3261E]/15"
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
        onPinTrigger={onPinTrigger}
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
