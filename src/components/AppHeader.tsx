import { BookOpen, FlaskConical } from 'lucide-react';

interface AppHeaderProps {
  onBackToDesk?: () => void;
  onOpenManual?: () => void;
}

export function AppHeader({ onBackToDesk, onOpenManual }: AppHeaderProps) {
  const brandContent = (
    <span className="flex items-center gap-2.5">
      <span className="font-stamp text-base tracking-wider text-[#E8DCC2] sm:text-lg">
        CRASH COURT
      </span>
      <span className="rounded-[2px] border border-[#B5842A] bg-[#D9A441] px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#2B2118] uppercase">
        FIELD CASEBOOK
      </span>
    </span>
  );

  return (
    <header className="border-b border-[#3A3026] bg-[#1A1612]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {onBackToDesk ? (
          <button
            type="button"
            onClick={onBackToDesk}
            title="Return to Case Desk"
            className="rounded-[2px] text-left transition-opacity hover:opacity-90"
          >
            {brandContent}
          </button>
        ) : (
          <div>{brandContent}</div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenManual && (
            <button
              type="button"
              onClick={onOpenManual}
              title="Open Field Manual & 4-Cause Cheat Sheet (Shortcut: H)"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#B5842A] bg-[#F3DFAD] px-2.5 py-1 font-mono text-[11px] font-bold text-[#2B2118] transition-colors hover:bg-[#D9A441]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#2B2118]" />
              <span>Field Manual (H)</span>
            </button>
          )}

          <div
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C9B99B]/45 bg-[#231D17] px-2.5 py-1 font-mono text-[10px] font-medium tracking-widest text-[#C9B99B] uppercase sm:text-[11px]"
            title="All flight telemetry and crash cases in Crash Court are 100% synthetic."
          >
            <FlaskConical className="h-3 w-3 shrink-0 text-[#D9A441]" />
            <span>SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION</span>
          </div>
        </div>
      </div>
    </header>
  );
}
