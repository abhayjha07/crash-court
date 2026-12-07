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
import { playSwitchClick } from '../../lib/soundFx';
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
    <div className="space-y-3.5 text-[#F2F0EA]">
      <PanelQuestionBanner
        question="Are the motors running evenly, or do we see abnormal structural or acoustic frequency spikes?"
        baseline="Normal: spectrum < 0.4g & balanced motors · Suspicious: sharp 115–180 Hz peak + 100% motor OR 8–28 Hz aliased spike."
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">VIBRATION RMS (t)</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              activeFrame.vibrationRmsG > 0.5 ? 'text-[#FF4D1A]' : 'text-[#E2B753]'
            }`}
          >
            {activeFrame.vibrationRmsG.toFixed(3)} g
          </div>
        </div>
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">FFT PEAK FREQ</div>
          <div
            className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
              (peakBin?.magnitudeG ?? 0) > 0.4 ? 'text-[#FF4D1A]' : 'text-[#F2F0EA]'
            }`}
          >
            {peakBin ? `${peakBin.freqHz} Hz (${peakBin.magnitudeG.toFixed(2)}g)` : '—'}
          </div>
        </div>
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">ATTITUDE (R / P / Y)</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F2F0EA]">
            {activeFrame.attitudeDeg[0].toFixed(0)}° / {activeFrame.attitudeDeg[1].toFixed(0)}° /{' '}
            {activeFrame.attitudeDeg[2].toFixed(0)}°
          </div>
        </div>
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-2.5">
          <div className="font-mono text-[10px] text-[#7A838E]">PACK VOLTAGE</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#F2F0EA]">
            {activeFrame.batteryV.toFixed(2)} V
          </div>
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-3">
        {/* FFT Spectrum */}
        <div className="hw-grid border border-[#242930] p-3 lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
              FRAME VIBRATION FFT (HZ VS G)
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] tabular-nums text-[#7A838E]">
              <span className="border border-[#242930] bg-[#0D0F12] px-1.5 py-0.5">
                Alias 8–28Hz: {aliasBandPeakG.toFixed(2)}g
              </span>
              <span className="border border-[#242930] bg-[#0D0F12] px-1.5 py-0.5">
                1x RPM 115–180Hz: {rpmBandPeakG.toFixed(2)}g
              </span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={spectrumData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                <CartesianGrid stroke="#1C2128" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="freqHz"
                  stroke="#242930"
                  tick={{ fontSize: 10, fill: '#7A838E', fontFamily: 'IBM Plex Mono' }}
                  tickFormatter={(v: number) => `${v}`}
                />
                <YAxis
                  stroke="#242930"
                  tick={{ fontSize: 10, fill: '#7A838E', fontFamily: 'IBM Plex Mono' }}
                  domain={[0, 'auto']}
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
                  labelFormatter={(label) => `${label} Hz`}
                />
                <ReferenceLine y={0.4} stroke="#FF4D1A" strokeDasharray="4 4" />
                <Bar dataKey="magnitudeG" name="Magnitude (g)" isAnimationActive={false}>
                  {spectrumData.map((entry) => (
                    <Cell
                      key={entry.freqHz}
                      fill={
                        entry.magnitudeG >= 0.75
                          ? '#FF4D1A'
                          : entry.magnitudeG >= 0.4
                            ? '#E2B753'
                            : '#5B8FB9'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live 4-motor PWM bars */}
        <div className="border border-[#242930] bg-[#0D0F12]/90 p-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-mono text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
              MOTOR PWM @ {currentTimeSec.toFixed(1)}S
            </h3>
            <span className="font-mono text-[10px] tabular-nums text-[#7A838E]">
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
                    <span className="font-mono font-semibold text-[#F2F0EA]">
                      M{index + 1}{' '}
                      <span className="text-[10px] font-normal text-[#7A838E]">
                        {index === 0
                          ? '(FR)'
                          : index === 1
                            ? '(FL)'
                            : index === 2
                              ? '(RR)'
                              : '(RL)'}
                      </span>
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        isSaturated
                          ? 'text-[#FF4D1A]'
                          : isElevated
                            ? 'text-[#E2B753]'
                            : 'text-[#3FB950]'
                      }`}
                    >
                      {pwm.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden border border-[#242930] bg-[#0A0B0D]">
                    <div
                      className={`h-full transition-all duration-150 ${
                        isSaturated
                          ? 'bg-[#FF4D1A]'
                          : isElevated
                            ? 'bg-[#E2B753]'
                            : 'bg-[#3FB950]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, pwm))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {saturatedMotors.length > 0 && (
            <div className="mt-4 flex items-start gap-2 border border-[#EF4444]/60 bg-[#EF4444]/10 p-2 text-xs text-[#EF4444]">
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
            <div className="mt-4 space-y-1.5 border border-[#E2B753]/50 bg-[#E2B753]/10 p-2.5 text-[11px]">
              <div className="font-mono font-semibold text-[#E2B753]">
                POST-VERDICT MARKERS
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onJumpToTime(faultOnsetSec);
                  }}
                  className="border border-[#E2B753]/60 bg-[#0A0B0D] px-2 py-0.5 font-mono tabular-nums text-[#E2B753] hover:bg-[#E2B753]/20"
                >
                  Onset {faultOnsetSec.toFixed(1)}s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onJumpToTime(impactSec);
                  }}
                  className="border border-[#EF4444]/60 bg-[#0A0B0D] px-2 py-0.5 font-mono tabular-nums text-[#EF4444] hover:bg-[#EF4444]/20"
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
