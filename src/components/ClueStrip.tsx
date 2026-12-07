import { BookmarkCheck, BookmarkPlus, Clock } from 'lucide-react';
import { getSubsystemMeta } from '../domain/subsystems';
import type { ClueDefinition } from '../domain/types';

interface ClueStripProps {
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onJumpToTime: (t: number) => void;
}

export function ClueStrip({
  clues,
  pinnedClueIds,
  onTogglePin,
  onJumpToTime,
}: ClueStripProps) {
  if (clues.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Panel observations available to pin"
      className="mt-4 rounded-md border border-[#1F2937] bg-[#0B0F14]/80 p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
          Panel Observations ({clues.length})
        </h3>
        <span className="text-[11px] text-[#94A3B8]">
          Verify telemetry before pinning to Evidence Board
        </span>
      </div>
      <div className="space-y-2">
        {clues.map((clue) => {
          const isPinned = pinnedClueIds.has(clue.id);
          const subsystem = getSubsystemMeta(clue.subsystem);
          return (
            <div
              key={clue.id}
              className={`flex flex-col gap-2 rounded border p-2.5 sm:flex-row sm:items-center sm:justify-between ${
                isPinned
                  ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10'
                  : 'border-[#1F2937] bg-[#11161D]'
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-[#E5E7EB]">
                    {clue.label}
                  </span>
                  <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5 text-[11px] text-[#94A3B8]">
                    {subsystem.shortName}
                  </span>
                  {clue.timestamp !== undefined && (
                    <button
                      type="button"
                      onClick={() => onJumpToTime(clue.timestamp!)}
                      className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#38BDF8] hover:border-[#38BDF8]/60"
                      title={`Jump scrubber to ${clue.timestamp.toFixed(1)}s`}
                    >
                      <Clock className="h-3 w-3" />
                      {clue.timestamp.toFixed(1)}s
                    </button>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  {clue.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTogglePin(clue.id)}
                aria-pressed={isPinned}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isPinned
                    ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8] hover:bg-[#38BDF8]/30'
                    : 'border-[#1F2937] bg-[#0B0F14] text-[#E5E7EB] hover:border-[#38BDF8]/60 hover:text-[#38BDF8]'
                }`}
              >
                {isPinned ? (
                  <>
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    Pinned
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    Pin to Board
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
