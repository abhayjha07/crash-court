import { BookOpen, Terminal, Volume2, VolumeX } from 'lucide-react';
import { playSwitchClick } from '../lib/soundFx';

interface AppHeaderProps {
  onBackToDesk?: () => void;
  onOpenManual?: () => void;
  audioEnabled?: boolean;
  onToggleAudio?: () => void;
}

export function AppHeader({
  onBackToDesk,
  onOpenManual,
  audioEnabled = false,
  onToggleAudio,
}: AppHeaderProps) {
  const brandContent = (
    <span className="flex items-center gap-2.5">
      <Terminal className="h-4 w-4 text-[#FF4D1A]" />
      <span className="font-display text-base font-bold tracking-wider text-[#F2F0EA] uppercase sm:text-lg">
        CRASH COURT
      </span>
      <span className="border border-[#242930] bg-[#14171C] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#E2B753] uppercase">
        BLACK-BOX RECON
      </span>
    </span>
  );

  return (
    <header className="border-b border-[#242930] bg-[#0D0F12]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {onBackToDesk ? (
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onBackToDesk();
            }}
            title="Return to Home Recon Menu"
            className="text-left transition-opacity hover:opacity-85"
          >
            {brandContent}
          </button>
        ) : (
          <div>{brandContent}</div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {onToggleAudio && (
            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                audioEnabled
                  ? 'border-[#E2B753]/60 bg-[#E2B753]/10 text-[#E2B753]'
                  : 'border-[#242930] bg-[#0A0B0D] text-[#7A838E] hover:text-[#F2F0EA]'
              }`}
            >
              {audioEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              <span>AUDIO:{audioEnabled ? 'ON' : 'OFF'}</span>
            </button>
          )}

          {onOpenManual && (
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onOpenManual();
              }}
              title="Open Pocket Field Manual & 4-Cause Cheat Sheet (Shortcut: H)"
              className="inline-flex items-center gap-1.5 border border-[#242930] bg-[#14171C] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F2F0EA] transition-colors hover:border-[#FF4D1A] hover:text-[#FF4D1A]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#FF4D1A]" />
              <span>MANUAL [H]</span>
            </button>
          )}

          <span
            className="border border-[#242930] bg-[#0A0B0D] px-2.5 py-1 font-mono text-[10px] tracking-widest text-[#7A838E] uppercase"
            title="All flight telemetry and crash cases in Crash Court are 100% synthetic."
          >
            SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
          </span>
        </div>
      </div>
    </header>
  );
}
