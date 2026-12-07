import { type RefObject, useEffect, useRef } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { playSwitchClick } from '../lib/soundFx';

interface ReconHudOverlayProps {
  yawDegRef: RefObject<number>;
  elapsedSec: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  scanlinesEnabled: boolean;
  onToggleScanlines: () => void;
  showTopStatus?: boolean;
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
  elapsedSec,
  audioEnabled,
  onToggleAudio,
  scanlinesEnabled,
  onToggleScanlines,
  showTopStatus = true,
}: ReconHudOverlayProps) {
  const tapeTrackRef = useRef<HTMLDivElement | null>(null);
  const hdgReadoutRef = useRef<HTMLSpanElement | null>(null);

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

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Subtle Optical Vignette */}
      <div aria-hidden="true" className="recon-vignette absolute inset-0" />

      {/* Ultra-subtle Scanlines strictly below Drawers & Modals */}
      {scanlinesEnabled && (
        <div aria-hidden="true" className="recon-scanlines absolute inset-0" />
      )}

      {/* Thin 16px Viewfinder Corner Brackets */}
      <span aria-hidden="true" className="absolute top-2 left-2 h-4 w-4 border-t border-l border-[#7A838E]/50" />
      <span aria-hidden="true" className="absolute top-2 right-2 h-4 w-4 border-t border-r border-[#7A838E]/50" />
      <span aria-hidden="true" className="absolute bottom-2 left-2 h-4 w-4 border-b border-l border-[#7A838E]/50" />
      <span aria-hidden="true" className="absolute right-2 bottom-2 h-4 w-4 border-r border-b border-[#7A838E]/50" />

      {/* Top-Center Slim Heading / Azimuth Tape strictly inside y = 8..32px safe band */}
      <div
        aria-hidden="true"
        className="absolute top-2 left-1/2 hidden h-6 w-[min(360px,42vw)] -translate-x-1/2 items-center gap-2 border border-[#242930]/90 bg-[#0D0F12]/70 px-2 backdrop-blur-xs sm:flex"
      >
        <div className="relative h-full flex-1 overflow-hidden">
          <span className="absolute top-0 bottom-0 left-1/2 z-10 w-px -translate-x-1/2 bg-[#FF4D1A]" />
          <div
            ref={tapeTrackRef}
            className="absolute top-0 bottom-0 left-1/2 flex items-center will-change-transform"
            style={{ width: `${CYCLE_WIDTH_PX * 3}px`, marginLeft: `${-CYCLE_WIDTH_PX}px` }}
          >
            {[0, 1, 2].map((cycle) => (
              <div
                key={cycle}
                className="relative flex h-full shrink-0 items-center"
                style={{ width: `${CYCLE_WIDTH_PX}px` }}
              >
                {COMPASS_TICKS.map((tick) => {
                  const isCardinal = tick.label.length === 1;
                  return (
                    <span
                      key={tick.deg}
                      className={`-translate-x-1/2 font-mono text-[9px] tracking-wider ${
                        isCardinal ? 'font-bold text-[#F2F0EA]' : 'text-[#7A838E]'
                      } absolute`}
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

        <span className="shrink-0 border-l border-[#242930] pl-2 font-mono text-[9px] tabular-nums text-[#7A838E]">
          AZM <span ref={hdgReadoutRef} className="font-semibold text-[#E2B753]">000</span>°
        </span>
      </div>

      {/* Top-Right Telemetry Status Bar on Home & Brief (Workspace unifies these cleanly in top-10 bar) */}
      {showTopStatus && (
        <div className="pointer-events-auto absolute top-2 right-3 flex items-center gap-1.5 border border-[#242930] bg-[#0D0F12]/80 px-2.5 py-1 font-mono text-[10px] text-[#7A838E] backdrop-blur-md">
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
            FX:{scanlinesEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      )}
    </div>
  );
}
