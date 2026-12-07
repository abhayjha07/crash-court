import { Briefcase, Clock, FileCheck2, Trash2, X } from 'lucide-react';
import { getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { ClueDefinition, EvidencePanelId } from '../domain/types';

interface EvidencePinboardProps {
  pinnedClues: readonly ClueDefinition[];
  onUnpin: (clueId: string) => void;
  onClearAll: () => void;
  onJumpToClue: (panel: EvidencePanelId, t?: number) => void;
  onFileVerdict?: () => void;
  onClose?: () => void;
}

export function EvidencePinboard({
  pinnedClues,
  onUnpin,
  onClearAll,
  onJumpToClue,
  onFileVerdict,
  onClose,
}: EvidencePinboardProps) {
  return (
    <aside
      aria-label="Investigator Evidence Bag"
      className="flex h-full flex-col rounded-[2px] border border-[#D9A441]/60 bg-[#2A2118] text-[#E8DCC2] shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#D9A441]/35 bg-[#211A13] px-4 py-3">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#D9A441]" />
          <h2 className="font-stamp text-xs tracking-wider text-[#E8DCC2] uppercase">
            Evidence Bag
          </h2>
          <span className="rounded-[2px] border border-[#D9A441]/50 bg-[#D9A441]/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#D9A441]">
            {pinnedClues.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {pinnedClues.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B]/30 px-2 py-0.5 text-[11px] text-[#C9B99B] hover:border-[#B3261E] hover:text-[#F2A6A2]"
            >
              <Trash2 className="h-3 w-3" />
              Clear All
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Evidence Bag"
              className="rounded-[2px] border border-[#C9B99B]/30 p-1 text-[#C9B99B] hover:border-[#D9A441] hover:text-[#E8DCC2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="paper-scroll flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {pinnedClues.length === 0 ? (
          <div className="rounded-[2px] border border-dashed border-[#D9A441]/40 bg-[#1F1811] p-5 text-center">
            <p className="font-stamp text-xs text-[#E8DCC2]">BAG IS EMPTY</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#C9B99B]/85">
              Inspect drone parts in the 3D wreckage, examine telemetry charts, and pin objective
              evidence tags before filing your verdict.
            </p>
          </div>
        ) : (
          pinnedClues.map((clue, index) => {
            const panel = getPanelMeta(clue.panel);
            const subsystem = getSubsystemMeta(clue.subsystem);
            return (
              <div
                key={clue.id}
                className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5 text-[#2B2118] shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-[2px] border border-[#2B2118]/25 bg-[#D9A441] px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#2B2118]">
                        TAG #{String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[10px] font-medium text-[#6B5B4A]">
                        {subsystem.shortName}
                      </span>
                      <button
                        type="button"
                        onClick={() => onJumpToClue(clue.panel, clue.timestamp)}
                        className="rounded-[2px] border border-[#4C6E8A]/40 bg-[#4C6E8A]/10 px-1.5 py-0.2 font-mono text-[10px] font-medium text-[#2B2118] hover:bg-[#4C6E8A]/20"
                      >
                        {panel.shortLabel}
                      </button>
                      {clue.timestamp !== undefined && (
                        <button
                          type="button"
                          onClick={() => onJumpToClue(clue.panel, clue.timestamp)}
                          className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#4C6E8A] hover:underline"
                        >
                          <Clock className="h-2.5 w-2.5" />
                          {clue.timestamp.toFixed(1)}s
                        </button>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-sans text-xs font-semibold text-[#2B2118]">
                      {clue.label}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#4A3C2E]">
                      {clue.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onUnpin(clue.id)}
                    aria-label={`Unpin ${clue.label}`}
                    className="shrink-0 rounded-[2px] border border-[#C9B99B] p-1 text-[#6B5B4A] hover:border-[#B3261E] hover:text-[#B3261E]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-2.5 border-t border-[#D9A441]/30 bg-[#211A13] px-4 py-3">
        <p className="font-mono text-[11px] text-[#C9B99B]">
          2–4 key clues ideal · Avoid pinning unrelated noise
        </p>
        {onFileVerdict && (
          <button
            type="button"
            onClick={onFileVerdict}
            className="flex w-full items-center justify-center gap-2 rounded-[2px] border-2 border-[#B3261E] bg-[#E8DCC2] px-3 py-2 font-stamp text-xs tracking-wider text-[#B3261E] transition-colors hover:bg-[#F2E9D5]"
          >
            <FileCheck2 className="h-4 w-4" />
            FILE VERDICT ({pinnedClues.length})
          </button>
        )}
      </div>
    </aside>
  );
}
