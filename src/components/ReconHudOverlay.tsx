import { type RefObject, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { playSwitchClick } from '../lib/soundFx';

interface ReconHudOverlayProps {
  yawDegRef: RefObject<number>;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  scanlinesEnabled: boolean;
  onToggleScanlines: () => void;
  placement?: 'top-right' | 'top-left-sub';
}

const COMPASS_TICKS: ReadonlyArray<{ deg: number; label: string }> = [
  { deg: 0, label: 'N' },
  { deg: 30, label: '030' },
  { deg: 60, label: '060' },
  { deg: 90, label: 'E' },
  { deg: 120, label: '120' },
  { deg: 150, label: '150' },
  { deg: 180, label: 'S' },
  { deg: 210, label: '210' },
  { deg: 240, label: '240' },
  { deg: 270, label: 'W' },
  { deg: 300, label: '300' },
  { deg: 330, label: '330' },
];

const PX_PER_DEG = 2.4;
const CYCLE_WIDTH_PX = 360 * PX_PER_DEG;

export function ReconHudOverlay({
  yawDegRef,
  audioEnabled,
  onToggleAudio,
  scanlinesEnabled,
  onToggleScanlines,
  placement = 'top-right',
}: ReconHudOverlayProps) {
  const tapeTrackRef = useRef<HTMLDivElement | null>(null);
  const hdgReadoutRef = useRef<HTMLSpanElement | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  // Subtle REC counter ticking once per second
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Zero-re-render 60fps compass tape tracking yawDegRef directly on DOM
  useEffect(() => {
    let rafId = 0;
    const syncTape = () => {
      const deg = ((yawDegRef.current % 360) + 360) % 360;
      const track = tapeTrackRef.current;
      if (track) {
        const shiftPx = -deg * PX_PER_DEG;
        track.style.transform = `translate3d(${shiftPx.toFixed(1)}px, 0, 0)`;
      }
      const labelEl = hdgReadoutRef.current;
      if (labelEl) {
        const rounded = Math.round(deg) % 360;
        const formatted = String(rounded).padStart(3, '0');
        if (labelEl.textContent !== formatted) {
          labelEl.textContent = formatted;
        }
      }
      rafId = window.requestAnimationFrame(syncTape);
    };
    rafId = window.requestAnimationFrame(syncTape);
    return () => window.cancelAnimationFrame(rafId);
  }, [yawDegRef]);

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  const statusPosClass =
    placement === 'top-left-sub'
      ? 'top-[52px] left-3'
      : 'top-3 right-3';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Subtle Optical Vignette */}
      <div aria-hidden="true" className="recon-vignette absolute inset-0" />

      {/* Toggleable Scanline Layer */}
      {scanlinesEnabled && (
        <div aria-hidden="true" className="recon-scanlines absolute inset-0" />
      )}

      {/* Thin 16px Viewfinder Corner Brackets */}
      <span aria-hidden="true" className="absolute top-2 left-2 h-4 w-4 border-t border-l border-[#7A838E]/55" />
      <span aria-hidden="true" className="absolute top-2 right-2 h-4 w-4 border-t border-r border-[#7A838E]/55" />
      <span aria-hidden="true" className="absolute bottom-2 left-2 h-4 w-4 border-b border-l border-[#7A838E]/55" />
      <span aria-hidden="true" className="absolute right-2 bottom-2 h-4 w-4 border-r border-b border-[#7A838E]/55" />

      {/* Top-Center Live Heading / Azimuth Tape */}
      <div
        aria-hidden="true"
        className="absolute top-2 left-1/2 hidden w-[320px] -translate-x-1/2 flex-col items-center sm:flex"
      >
        <div className="relative h-5 w-full overflow-hidden border-b border-[#242930]/90 bg-[#0D0F12]/55 backdrop-blur-xs">
          {/* Center Index Notch */}
          <span className="absolute top-0 bottom-0 left-1/2 z-10 w-px -translate-x-1/2 bg-[#FF4D1A]" />

          {/* Seamless 3-Cycle Sliding Heading Tape */}
          <div
            ref={tapeTrackRef}
            className="absolute top-0 bottom-0 left-1/2 flex will-change-transform"
            style={{ width: `${CYCLE_WIDTH_PX * 3}px`, marginLeft: `${-CYCLE_WIDTH_PX}px` }}
          >
            {[0, 1, 2].map((cycle) => (
              <div
                key={cycle}
                className="relative h-full shrink-0"
                style={{ width: `${CYCLE_WIDTH_PX}px` }}
              >
                {COMPASS_TICKS.map((tick) => {
                  const isCardinal = tick.label.length === 1;
                  return (
                    <span
                      key={tick.deg}
                      className={`absolute top-0.5 -translate-x-1/2 font-mono text-[9px] tracking-wider ${
                        isCardinal ? 'font-semibold text-[#F2F0EA]' : 'text-[#7A838E]'
                      }`}
                      style={{ left: `${tick.deg * PX_PER_DEG}px` }}
                    >
                      {tick.label}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-0.5 font-mono text-[9px] tabular-nums text-[#7A838E]">
          AZM <span ref={hdgReadoutRef} className="text-[#F2F0EA]">000</span>°
        </div>
      </div>

      {/* Tiny Corner Telemetry Status + Audio / HUD FX Hardware Switches */}
      <div
        className={`pointer-events-auto absolute flex items-center gap-1.5 border border-[#242930] bg-[#0D0F12]/80 px-2 py-1 font-mono text-[10px] text-[#7A838E] backdrop-blur-md ${statusPosClass}`}
      >
        <span className="inline-flex items-center gap-1.5 text-[#F2F0EA]">
          <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse bg-[#FF4D1A]" />
          <span>REC</span>
          <span className="tabular-nums text-[#7A838E]">
            00:{mins}:{secs}
          </span>
        </span>

        <span className="h-3 w-px bg-[#242930]" aria-hidden="true" />

        <button
          type="button"
          onClick={onToggleAudio}
          aria-pressed={audioEnabled}
          title="Toggle synthesized tactile hardware sound FX"
          className={`inline-flex items-center gap-1 px-1 py-0.2 transition-colors ${
            audioEnabled ? 'text-[#E2B753]' : 'text-[#7A838E] hover:text-[#F2F0EA]'
          }`}
        >
          {audioEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
          <span>AUDIO:{audioEnabled ? 'ON' : 'OFF'}</span>
        </button>

        <span className="h-3 w-px bg-[#242930]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            playSwitchClick();
            onToggleScanlines();
          }}
          aria-pressed={scanlinesEnabled}
          title="Toggle optical scanline overlay"
          className={`px-1 py-0.2 transition-colors ${
            scanlinesEnabled ? 'text-[#F2F0EA]' : 'text-[#7A838E] hover:text-[#F2F0EA]'
          }`}
        >
          HUD FX:{scanlinesEnabled ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}
