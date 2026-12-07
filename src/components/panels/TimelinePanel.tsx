import { Check, Clock, Flag, Pin } from 'lucide-react';
import { getSubsystemMeta } from '../../domain/subsystems';
import type { ClueDefinition, TimelineEvent } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';
import { PanelQuestionBanner } from './PanelQuestionBanner';

interface TimelinePanelProps {
  events: readonly TimelineEvent[];
  currentTimeSec: number;
  faultOnsetSec: number;
  impactSec: number;
  postVerdictReview: boolean;
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onPinTrigger?: (clue: ClueDefinition, originRect?: DOMRect) => void;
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
  onPinTrigger,
  onJumpToTime,
}: TimelinePanelProps) {
  const matchingClueForEvent = (evt: TimelineEvent): ClueDefinition | undefined =>
    clues.find(
      (c) =>
        c.timestamp !== undefined &&
        Math.abs(c.timestamp - evt.t) <= 0.25 &&
        c.subsystem === evt.subsystem,
    ) ??
    clues.find(
      (c) => c.timestamp !== undefined && Math.abs(c.timestamp - evt.t) <= 0.25,
    );

  return (
    <div className="space-y-3.5 text-[#2B2118]">
      <PanelQuestionBanner
        question="What exact sequence of alerts and mode changes preceded the impact?"
        baseline="Normal: routine flight status logs · Suspicious: uncommanded mode flips, sensor alarms, or sudden roll/pitch spikes."
      />

      <ol className="space-y-2">
        {events.map((evt) => {
          const subsystem = getSubsystemMeta(evt.subsystem);
          const isCurrent = Math.abs(evt.t - currentTimeSec) <= 0.4;
          const isOnset = postVerdictReview && Math.abs(evt.t - faultOnsetSec) <= 0.35;
          const isImpact = postVerdictReview && Math.abs(evt.t - impactSec) <= 0.35;
          const matchedClue = matchingClueForEvent(evt);
          const pinned = matchedClue ? pinnedClueIds.has(matchedClue.id) : false;

          const severityStyles =
            evt.severity === 'critical'
              ? 'border-[#B3261E] bg-[#B3261E]/12 text-[#B3261E]'
              : evt.severity === 'warn'
                ? 'border-[#B47B1B] bg-[#D9A441]/25 text-[#2B2118]'
                : 'border-[#4C6E8A] bg-[#4C6E8A]/12 text-[#4C6E8A]';

          return (
            <li
              key={evt.id}
              className={`rounded-[2px] border p-2.5 transition-colors ${
                isCurrent
                  ? 'border-[#D9A441] bg-[#D9A441]/20'
                  : 'border-[#C9B99B] bg-[#F2E9D5]'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpToTime(evt.t)}
                      className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#2B2118] hover:border-[#4C6E8A]"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#4C6E8A]" />
                      {evt.t.toFixed(1)}s
                    </button>

                    <span
                      className={`rounded-[2px] border px-1.5 py-0.5 font-stamp text-[10px] font-bold uppercase ${severityStyles}`}
                    >
                      {evt.severity}
                    </span>

                    <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5 font-mono text-[10px] text-[#6B5B4A]">
                      {subsystem.shortName}
                    </span>

                    {isOnset && (
                      <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#B47B1B] bg-[#D9A441] px-1.5 py-0.5 font-stamp text-[10px] font-bold text-[#2B2118]">
                        <Flag className="h-2.5 w-2.5" />
                        FAULT ONSET
                      </span>
                    )}

                    {isImpact && (
                      <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#B3261E] bg-[#B3261E] px-1.5 py-0.5 font-stamp text-[10px] font-bold text-[#F2E9D5]">
                        <Flag className="h-2.5 w-2.5" />
                        IMPACT
                      </span>
                    )}
                  </div>

                  <h3 className="font-sans text-xs font-semibold text-[#2B2118]">{evt.title}</h3>
                  <p className="text-xs leading-relaxed text-[#4A3C2E]">{evt.detail}</p>
                </div>

                {matchedClue &&
                  (pinned ? (
                    <button
                      type="button"
                      onClick={() => onTogglePin(matchedClue.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-[2px] border border-[#5E7F5A] bg-[#E8DCC2] px-2 py-0.5 font-stamp text-[10px] font-semibold text-[#5E7F5A]"
                    >
                      <Check className="h-3 w-3" />
                      PINNED ✓
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        onPinTrigger?.(matchedClue, e.currentTarget.getBoundingClientRect());
                        onTogglePin(matchedClue.id);
                      }}
                      className="brass-tag shrink-0 rounded-[2px] px-2 py-0.5 font-sans text-[10px]"
                    >
                      <Pin className="h-2.5 w-2.5" />
                      Pin Evidence
                    </button>
                  ))}
              </div>
            </li>
          );
        })}
      </ol>

      <ClueStrip
        clues={clues}
        pinnedClueIds={pinnedClueIds}
        onTogglePin={onTogglePin}
        onPinTrigger={onPinTrigger}
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
