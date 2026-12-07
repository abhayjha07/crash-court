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
      className="mt-1 border border-[#242930] bg-[#080A0D] p-4 text-[#F2F0EA]"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2630] pb-2">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-[#F2F0EA] uppercase">
          EVIDENCE LOG · PIN CLUES
        </span>
        <span className="font-mono text-[10px] text-[#A6B0BC]">
          Pin objective anomalies · Ignore benign noise
        </span>
      </div>

      <div className="space-y-3">
        {clues.map((clue) => {
          const pinned = pinnedClueIds.has(clue.id);
          const subsystem = getSubsystemMeta(clue.subsystem);
          return (
            <div
              key={clue.id}
              className={`flex flex-col justify-between gap-3 border p-3.5 transition-colors sm:flex-row sm:items-center ${
                pinned
                  ? 'border-[#3FB950]/75 bg-[#3FB950]/10'
                  : 'border-[#1F2630] bg-[#0D0F12]'
              }`}
            >
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="border border-[#242930] bg-[#141920] px-1.5 py-0.5 font-mono text-[10px] text-[#A6B0BC]">
                    {subsystem.shortName}
                  </span>
                  {clue.timestamp !== undefined && onJumpToTime && (
                    <button
                      type="button"
                      onClick={() => {
                        playSwitchClick();
                        onJumpToTime(clue.timestamp!);
                      }}
                      className="inline-flex items-center gap-1 border border-[#6CA6D9]/45 bg-[#6CA6D9]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#F2F0EA] hover:border-[#6CA6D9]"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#6CA6D9]" />
                      {clue.timestamp.toFixed(1)}s
                    </button>
                  )}
                  <span className="font-sans text-xs font-semibold text-[#F2F0EA]">
                    {clue.label}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#D5DBE2]">{clue.summary}</p>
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
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 border border-[#3FB950] bg-[#3FB950]/18 px-3 py-1.5 font-mono text-[11px] font-bold tracking-wider text-[#3FB950] hover:bg-[#3FB950]/28"
                >
                  <Check className="h-3.5 w-3.5" />
                  PINNED ✓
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
                  className="group inline-flex shrink-0 items-center justify-center gap-1.5 border border-[#FF4D1A] bg-[#FF4D1A]/18 px-3 py-1.5 font-mono text-[11px] font-bold tracking-wider text-[#F2F0EA] transition-colors hover:bg-[#FF4D1A] hover:text-[#0A0B0D]"
                >
                  <Pin className="h-3.5 w-3.5 text-[#FF4D1A] group-hover:text-[#0A0B0D]" />
                  PIN EVIDENCE
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
