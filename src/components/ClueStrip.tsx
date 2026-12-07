import { Check, Clock, Pin } from 'lucide-react';
import { getSubsystemMeta } from '../domain/subsystems';
import type { ClueDefinition } from '../domain/types';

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
      aria-label="Field evidence slips in this panel"
      className="rounded-[2px] border border-[#C9B99B] bg-[#EFE5CE] p-3 text-[#2B2118]"
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#D8CBB0] pb-1.5">
        <span className="font-stamp text-[11px] tracking-wider text-[#2B2118] uppercase">
          Evidence Slips · Pin Key Clues
        </span>
        <span className="font-mono text-[10px] text-[#6B5B4A]">
          Pin objective anomalies · Ignore normal noise
        </span>
      </div>

      <div className="space-y-2">
        {clues.map((clue) => {
          const pinned = pinnedClueIds.has(clue.id);
          const subsystem = getSubsystemMeta(clue.subsystem);
          return (
            <div
              key={clue.id}
              className={`flex flex-col justify-between gap-2 rounded-[2px] border p-2.5 transition-colors sm:flex-row sm:items-center ${
                pinned
                  ? 'border-[#5E7F5A] bg-[#5E7F5A]/10'
                  : 'border-[#C9B99B] bg-[#F2E9D5]'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#6B5B4A]">
                    {subsystem.shortName}
                  </span>
                  {clue.timestamp !== undefined && onJumpToTime && (
                    <button
                      type="button"
                      onClick={() => onJumpToTime(clue.timestamp!)}
                      className="inline-flex items-center gap-1 rounded-[2px] border border-[#4C6E8A]/45 bg-[#4C6E8A]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[#2B2118] hover:bg-[#4C6E8A]/20"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#4C6E8A]" />
                      {clue.timestamp.toFixed(1)}s
                    </button>
                  )}
                  <span className="font-sans text-xs font-semibold text-[#2B2118]">
                    {clue.label}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#4A3C2E]">{clue.summary}</p>
              </div>

              {pinned ? (
                <button
                  type="button"
                  onClick={() => onTogglePin(clue.id)}
                  aria-pressed={true}
                  title="Click to unpin evidence from Evidence Bag"
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-[2px] border-2 border-[#5E7F5A] bg-[#E8DCC2] px-2.5 py-1 font-stamp text-[11px] font-semibold tracking-wider text-[#5E7F5A] hover:bg-[#5E7F5A]/15"
                >
                  <Check className="h-3 w-3" />
                  PINNED ✓
                </button>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    onPinTrigger?.(clue, e.currentTarget.getBoundingClientRect());
                    onTogglePin(clue.id);
                  }}
                  aria-pressed={false}
                  className="brass-tag shrink-0 justify-center rounded-[2px] font-sans hover:brightness-105 active:translate-y-px"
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
