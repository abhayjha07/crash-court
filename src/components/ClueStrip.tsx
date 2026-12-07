import { Check, Clock, Pin } from 'lucide-react';
import { getSubsystemMeta } from '../domain/subsystems';
import type { ClueDefinition } from '../domain/types';
import { playPinSnap, playSwitchClick } from '../lib/soundFx';

interface ClueStripProps {
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onPinTrigger?: (clue: ClueDefinition, originRect?: DOMRect) => void;
  onJumpToTime?: (t: number) => void;
}

export function ClueStrip({
  clues,
  pinnedClueIds,
  onTogglePin,
  onPinTrigger,
  onJumpToTime,
}: ClueStripProps) {
  if (clues.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Evidence clues in this panel"
      className="border border-[#242930] bg-[#0D0F12]/90 p-3 text-[#F2F0EA]"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#242930] pb-1.5">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
          EVIDENCE LOG · PIN CLUES
        </span>
        <span className="font-mono text-[10px] text-[#7A838E]">
          Pin objective anomalies · Ignore benign noise
        </span>
      </div>

      <div className="space-y-2">
        {clues.map((clue) => {
          const pinned = pinnedClueIds.has(clue.id);
          const subsystem = getSubsystemMeta(clue.subsystem);
          return (
            <div
              key={clue.id}
              className={`flex flex-col justify-between gap-2 border p-2.5 transition-colors sm:flex-row sm:items-center ${
                pinned
                  ? 'border-[#3FB950]/70 bg-[#3FB950]/10'
                  : 'border-[#242930] bg-[#0A0B0D]/80'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="border border-[#242930] bg-[#14171C] px-1.5 py-0.5 font-mono text-[10px] text-[#7A838E]">
                    {subsystem.shortName}
                  </span>
                  {clue.timestamp !== undefined && onJumpToTime && (
                    <button
                      type="button"
                      onClick={() => {
                        playSwitchClick();
                        onJumpToTime(clue.timestamp!);
                      }}
                      className="inline-flex items-center gap-1 border border-[#5B8FB9]/45 bg-[#5B8FB9]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#F2F0EA] hover:border-[#5B8FB9]"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#5B8FB9]" />
                      {clue.timestamp.toFixed(1)}s
                    </button>
                  )}
                  <span className="font-sans text-xs font-semibold text-[#F2F0EA]">
                    {clue.label}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#7A838E]">{clue.summary}</p>
              </div>

              {pinned ? (
                <button
                  type="button"
                  onClick={() => {
                    playSwitchClick();
                    onTogglePin(clue.id);
                  }}
                  aria-pressed={true}
                  title="Click to remove clue from Evidence Bag"
                  className="inline-flex shrink-0 items-center justify-center gap-1 border border-[#3FB950] bg-[#3FB950]/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#3FB950] hover:bg-[#3FB950]/25"
                >
                  <Check className="h-3 w-3" />
                  PINNED
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    playPinSnap();
                    onPinTrigger?.(clue, e.currentTarget.getBoundingClientRect());
                    onTogglePin(clue.id);
                  }}
                  aria-pressed={false}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 border border-[#FF4D1A]/75 bg-[#FF4D1A]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#FF4D1A] transition-colors hover:bg-[#FF4D1A] hover:text-[#0A0B0D]"
                >
                  <Pin className="h-3 w-3" />
                  Pin Evidence
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
