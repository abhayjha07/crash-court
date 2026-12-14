import { memo } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { CaseData, ClueDefinition, TelemetryFrame } from '../domain/types';
import { PLAYBACK_SPEEDS, type PlaybackSpeed } from '../lib/useFlightPlayback';

const AltitudeTrace = memo(function AltitudeTrace({ data }: { data: CaseData }) {
  const { frames, flightDurationSec } = data;
  const ceiling = Math.max(1, ...frames.map((f) => Math.max(f.baroAltM, f.gpsAltM)));
  const points = (key: 'gpsAltM' | 'baroAltM') =>
    frames.map((f) => `${(600 * f.t) / flightDurationSec},${39 - (36 * f[key]) / ceiling}`).join(' ');
  return (
    <svg className="h-full w-full" viewBox="0 0 600 42" preserveAspectRatio="none" aria-hidden>
      <path d="M0 21H600 M150 0V42 M300 0V42 M450 0V42" stroke="#374350" strokeDasharray="3 4" />
      <polygon points={`0,42 ${points('baroAltM')} 600,42`} fill="#efc26a" opacity=".09" />
      <polyline
        points={points('baroAltM')}
        fill="none"
        stroke="#efc26a"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      <polyline
        points={points('gpsAltM')}
        fill="none"
        stroke="#81d4ff"
        strokeDasharray="5 3"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
});

export function LogPreview({ data }: { data: CaseData }) {
  return (
    <figure className="w-full max-w-[440px] border-l-2 border-[#efc26a] bg-[#0e1319]/95 px-3 py-2">
      <figcaption className="flex justify-between font-mono text-[11px] text-[#bec9d4]">
        <span>
          {data.code} / ALTITUDE · {data.flightDurationSec}s
        </span>
        <span>
          <span className="text-[#efc26a]">━ BARO</span> <span className="text-[#81d4ff]">┄ GPS</span>
        </span>
      </figcaption>
      <div className="mt-2 h-10">
        <AltitudeTrace data={data} />
      </div>
    </figure>
  );
}

interface RecorderProps {
  data: CaseData;
  frame: TelemetryFrame;
  observations?: readonly ClueDefinition[];
  playing: boolean;
  speed: PlaybackSpeed;
  review: boolean;
  toggle: () => void;
  reset: () => void;
  seek: (time: number) => void;
  changeSpeed: (speed: PlaybackSpeed) => void;
}

export function FlightRecorder({
  data,
  frame,
  observations = [],
  playing,
  speed,
  review,
  toggle,
  reset,
  seek,
  changeSpeed,
}: RecorderProps) {
  const duration = data.flightDurationSec;
  const action = playing ? 'Pause' : frame.t >= duration ? 'Replay' : 'Play';
  return (
    <section
      aria-label="Flight recorder"
      className="recorder pointer-events-auto mx-auto w-full max-w-2xl border border-[#39424b] bg-[#0c1117] px-2 py-1.5 font-mono text-[11px] tabular-nums text-[#edece6]"
    >
      <div className="flex items-center justify-between">
        <span className="text-[#efc26a]">━ BARO {frame.baroAltM.toFixed(1)} m</span>
        <span className="text-[#81d4ff]">┄ GPS {frame.gpsAltM.toFixed(1)} m</span>
        <span>
          {frame.t.toFixed(2)} / {duration}s
        </span>
      </div>
      <div className="relative my-1 h-10 bg-[#080c10]">
        <AltitudeTrace data={data} />
        {observations.map((clue) =>
          clue.timestamp === undefined ? null : (
            <span
              key={clue.id}
              aria-hidden
              className="absolute inset-y-0 border-l border-dashed border-[#83dba6]"
              style={{ left: `${(100 * clue.timestamp) / duration}%` }}
            />
          ),
        )}
        {review && (
          <span
            className="absolute inset-y-0 border-l border-dashed border-[#ff7042]"
            style={{ left: `${(100 * data.faultOnsetSec) / duration}%` }}
          />
        )}
        <span
          className="absolute inset-y-0 w-0.5 bg-white"
          style={{ left: `${(100 * frame.t) / duration}%` }}
        />
        <input
          type="range"
          min="0"
          max={duration}
          step="0.05"
          value={frame.t}
          aria-label="Flight time in seconds"
          aria-valuetext={`${frame.t.toFixed(2)} seconds`}
          className="absolute inset-0 h-full w-full opacity-0"
          onChange={(e) => seek(e.currentTarget.valueAsNumber)}
        />
      </div>
      <div className="flex items-center gap-1">
        <button
          aria-label={action + ' flight'}
          className="flex items-center gap-1 bg-[#ff693b] font-bold text-black uppercase"
          onClick={toggle}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />} {action}
        </button>
        <button aria-label="Reset flight to zero" onClick={reset}>
          <RotateCcw size={14} />
        </button>
        {observations.length ? (
          <div
            className="hidden min-w-0 items-center gap-1 overflow-x-auto lg:flex"
            aria-label="Pinned observations"
          >
            {observations.map((clue) =>
              clue.timestamp === undefined ? null : (
                <button
                  key={clue.id}
                  title={clue.label}
                  aria-label={`Seek to ${clue.label} at ${clue.timestamp}s`}
                  className="shrink-0 text-[#83dba6]"
                  onClick={() => seek(clue.timestamp!)}
                >
                  {clue.timestamp.toFixed(1)}s
                </button>
              ),
            )}
          </div>
        ) : (
          <span className="mr-auto hidden text-[#aebac7] sm:inline">DRAG TO SEEK</span>
        )}
        <div className="ml-auto flex gap-1">
          {PLAYBACK_SPEEDS.map((rate) => (
            <button key={rate} aria-pressed={speed === rate} onClick={() => changeSpeed(rate)}>
              {rate}x
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
