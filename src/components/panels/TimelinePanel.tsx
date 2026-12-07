import { Check, Clock, Flag, Pin } from 'lucide-react';
import { getSubsystemMeta } from '../../domain/subsystems';
import type { ClueDefinition, TimelineEvent } from '../../domain/types';
import { playPinSnap, playSwitchClick } from '../../lib/soundFx';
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
    <div className="space-y-3.5 text-[#F2F0EA]">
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
              ? 'border-[#EF4444]/60 bg-[#EF4444]/12 text-[#EF4444]'
              : evt.severity === 'warn'
                ? 'border-[#E2B753]/60 bg-[#E2B753]/12 text-[#E2B753]'
                : 'border-[#5B8FB9]/60 bg-[#5B8FB9]/12 text-[#5B8FB9]';

          return (
            <li
              key={evt.id}
              className={`border p-2.5 transition-colors ${
                isCurrent
                  ? 'border-[#E2B753] bg-[#E2B753]/10'
                  : 'border-[#242930] bg-[#0D0F12]/90'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSwitchClick();
                        onJumpToTime(evt.t);
                      }}
                      className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#F2F0EA] hover:border-[#5B8FB9]"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#5B8FB9]" />
                      {evt.t.toFixed(1)}s
                    </button>

                    <span
                      className={`border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${severityStyles}`}
                    >
                      {evt.severity}
                    </span>

                    <span className="border border-[#242930] bg-[#14171C] px-1.5 py-0.5 font-mono text-[10px] text-[#7A838E]">
                      {subsystem.shortName}
                    </span>

                    {isOnset && (
                      <span className="inline-flex items-center gap-1 border border-[#E2B753] bg-[#E2B753] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0A0B0D]">
                        <Flag className="h-2.5 w-2.5" />
                        FAULT ONSET
                      </span>
                    )}

                    {isImpact && (
                      <span className="inline-flex items-center gap-1 border border-[#EF4444] bg-[#EF4444] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0A0B0D]">
                        <Flag className="h-2.5 w-2.5" />
                        IMPACT
                      </span>
                    )}
                  </div>

                  <h3 className="font-sans text-xs font-semibold text-[#F2F0EA]">{evt.title}</h3>
                  <p className="text-xs leading-relaxed text-[#7A838E]">{evt.detail}</p>
                </div>

                {matchedClue &&
                  (pinned ? (
                    <button
                      type="button"
                      onClick={() => {
                        playSwitchClick();
                        onTogglePin(matchedClue.id);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 border border-[#3FB950] bg-[#3FB950]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3FB950]"
                    >
                      <Check className="h-3 w-3" />
                      PINNED
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        playPinSnap();
                        onPinTrigger?.(matchedClue, e.currentTarget.getBoundingClientRect());
                        onTogglePin(matchedClue.id);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 border border-[#FF4D1A]/75 bg-[#FF4D1A]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FF4D1A] hover:bg-[#FF4D1A] hover:text-[#0A0B0D]"
                    >
                      <Pin className="h-2.5 w-2.5" />
                      Pin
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
