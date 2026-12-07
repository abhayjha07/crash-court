import { Bookmark, Clock, Trash2, X } from 'lucide-react';
import { getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { ClueDefinition, EvidencePanelId } from '../domain/types';

interface EvidencePinboardProps {
  pinnedClues: readonly ClueDefinition[];
  onUnpin: (clueId: string) => void;
  onClearAll: () => void;
  onJumpToClue: (panel: EvidencePanelId, t?: number) => void;
}

export function EvidencePinboard({
  pinnedClues,
  onUnpin,
  onClearAll,
  onJumpToClue,
}: EvidencePinboardProps) {
  return (
    <aside
      aria-label="Evidence Pinboard"
      className="flex flex-col rounded-lg border border-[#1F2937] bg-[#11161D]"
    >
      <div className="flex items-center justify-between border-b border-[#1F2937] px-3.5 py-3">
        <div className="flex items-center gap-2">
          <Bookmark className="h-4 w-4 text-[#38BDF8]" />
          <h2 className="text-xs font-semibold tracking-wider text-[#E5E7EB] uppercase">
            Evidence Pinboard
          </h2>
          <span className="rounded bg-[#0B0F14] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#38BDF8]">
            {pinnedClues.length}
          </span>
        </div>

        {pinnedClues.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#94A3B8] hover:bg-[#0B0F14] hover:text-[#EF4444]"
            title="Clear all pinned evidence"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      <div className="p-3">
        {pinnedClues.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#1F2937] bg-[#0B0F14]/60 p-4 text-center">
            <p className="text-xs font-medium text-[#94A3B8]">No evidence pinned yet.</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]/80">
              Review each sensor panel and pin verified anomalies to support your verdict.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {pinnedClues.map((clue) => {
              const subsystem = getSubsystemMeta(clue.subsystem);
              const panel = getPanelMeta(clue.panel);
              return (
                <li
                  key={clue.id}
                  className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#E5E7EB]">
                      {clue.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnpin(clue.id)}
                      aria-label={`Unpin ${clue.label}`}
                      className="rounded p-0.5 text-[#94A3B8] hover:bg-[#11161D] hover:text-[#EF4444]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5 text-[10px] text-[#94A3B8]">
                      {subsystem.shortName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToClue(clue.panel, clue.timestamp)}
                      className="rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5 text-[10px] text-[#38BDF8] hover:border-[#38BDF8]/60"
                    >
                      {panel.shortLabel}
                    </button>
                    {clue.timestamp !== undefined && (
                      <button
                        type="button"
                        onClick={() => onJumpToClue(clue.panel, clue.timestamp)}
                        className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#11161D] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#38BDF8] hover:border-[#38BDF8]/60"
                      >
                        <Clock className="h-2.5 w-2.5" />
                        {clue.timestamp.toFixed(1)}s
                      </button>
                    )}
                  </div>

                  <p className="mt-1.5 text-[11px] leading-relaxed text-[#94A3B8]">
                    {clue.summary}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
