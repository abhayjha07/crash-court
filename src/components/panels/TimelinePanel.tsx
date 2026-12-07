import { BookmarkCheck, BookmarkPlus, Clock } from 'lucide-react';
import { getSubsystemMeta } from '../../domain/subsystems';
import type { ClueDefinition, TimelineEvent } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';

interface TimelinePanelProps {
  events: readonly TimelineEvent[];
  currentTimeSec: number;
  faultOnsetSec: number;
  impactSec: number;
  postVerdictReview: boolean;
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onJumpToTime: (t: number) => void;
}

export function TimelinePanel({
  events,
  currentTimeSec,
  faultOnsetSec,
  impactSec,
  postVerdictReview,
  clues,
  pinnedClueIds,
  onTogglePin,
  onJumpToTime,
}: TimelinePanelProps) {
  const findClueForEvent = (evt: TimelineEvent): ClueDefinition | undefined =>
    clues.find(
      (c) =>
        c.subsystem === evt.subsystem &&
        c.timestamp !== undefined &&
        Math.abs(c.timestamp - evt.t) < 0.01,
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
        <span>Click any event to synchronize the flight time scrubber.</span>
        <span className="font-mono tabular-nums text-[#38BDF8]">
          Playhead: {currentTimeSec.toFixed(1)}s
        </span>
      </div>

      <ol className="space-y-2.5">
        {events.map((evt) => {
          const isReached = evt.t <= currentTimeSec + 0.01;
          const isCurrent = Math.abs(evt.t - currentTimeSec) <= 0.5;
          const subsystem = getSubsystemMeta(evt.subsystem);
          const matchingClue = findClueForEvent(evt);
          const isPinned = matchingClue ? pinnedClueIds.has(matchingClue.id) : false;

          const severityStyles =
            evt.severity === 'critical'
              ? 'border-[#EF4444]/50 bg-[#EF4444]/10 text-[#EF4444]'
              : evt.severity === 'warn'
                ? 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B]'
                : 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]';

          return (
            <li
              key={evt.id}
              className={`rounded-md border p-3 transition-colors ${
                isCurrent
                  ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                  : isReached
                    ? 'border-[#1F2937] bg-[#0B0F14]'
                    : 'border-[#1F2937]/70 bg-[#0B0F14]/50 opacity-65'
              }`}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onJumpToTime(evt.t)}
                      className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#11161D] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#38BDF8] hover:border-[#38BDF8]/60"
                    >
                      <Clock className="h-3 w-3" />
                      {evt.t.toFixed(1)}s
                    </button>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${severityStyles}`}
                    >
                      {evt.severity}
                    </span>
                    <span className="rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5 text-[11px] text-[#94A3B8]">
                      {subsystem.name}
                    </span>
                    {postVerdictReview && Math.abs(evt.t - faultOnsetSec) < 0.01 && (
                      <span className="rounded border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F59E0B]">
                        FAULT ONSET
                      </span>
                    )}
                    {postVerdictReview && Math.abs(evt.t - impactSec) < 0.01 && (
                      <span className="rounded border border-[#EF4444]/50 bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#EF4444]">
                        IMPACT
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-medium text-[#E5E7EB]">{evt.title}</h4>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">{evt.detail}</p>
                </div>

                {matchingClue && (
                  <button
                    type="button"
                    onClick={() => onTogglePin(matchingClue.id)}
                    aria-pressed={isPinned}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium ${
                      isPinned
                        ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
                        : 'border-[#1F2937] bg-[#11161D] text-[#E5E7EB] hover:border-[#38BDF8]/60'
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
                        Pin Clue
                      </>
                    )}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <ClueStrip
        clues={clues}
        pinnedClueIds={pinnedClueIds}
        onTogglePin={onTogglePin}
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
