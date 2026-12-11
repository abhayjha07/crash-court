import { Briefcase, Clock, FileCheck2, Trash2, X } from 'lucide-react';
import { getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import type { ClueDefinition, EvidencePanelId } from '../domain/types';
import { playSwitchClick } from '../lib/soundFx';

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
      aria-label="Evidence Locker"
      className="hw-glass flex h-full flex-col border border-[#242930] text-[#F2F0EA] shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#242930] bg-[#0D0F12]/95 px-4 py-3">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-[#FF4D1A]" />
          <h2 className="font-mono text-xs font-semibold tracking-wider text-[#F2F0EA] uppercase">
            EVIDENCE BAG
          </h2>
          <span className="border border-[#E2B753]/50 bg-[#E2B753]/15 px-1.5 py-0.2 font-mono text-[11px] font-semibold tabular-nums text-[#E2B753]">
            {pinnedClues.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {pinnedClues.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onClearAll();
              }}
              className="inline-flex items-center gap-1 border border-[#242930] px-2 py-0.5 font-mono text-[10px] text-[#7A838E] hover:border-[#EF4444] hover:text-[#EF4444]"
            >
              <Trash2 className="h-3 w-3" />
              UNPIN ALL
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Evidence Bag"
              className="border border-[#242930] p-1 text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="hw-scroll flex-1 space-y-2 overflow-y-auto p-3.5">
        {pinnedClues.length === 0 ? (
          <div className="border border-dashed border-[#242930] bg-[#0A0B0D]/70 p-5 text-center">
            <p className="font-mono text-xs font-semibold text-[#F2F0EA] uppercase">NO CLUES LOGGED</p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#7A838E]">
              Open Telemetry, choose a panel, and select Pin Evidence on a clue that supports your cause.
              Use its timestamp to inspect the signal before submitting a verdict.
            </p>
          </div>
        ) : (
          pinnedClues.map((clue, index) => {
            const panel = getPanelMeta(clue.panel);
            const subsystem = getSubsystemMeta(clue.subsystem);
            return (
              <div
                key={clue.id}
                className="border border-[#242930] bg-[#0A0B0D]/90 p-2.5 text-[#F2F0EA]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="border border-[#E2B753]/50 bg-[#E2B753]/15 px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#E2B753]">
                        #{String(index + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono text-[10px] text-[#7A838E]">
                        {subsystem.shortName}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playSwitchClick();
                          onJumpToClue(clue.panel, clue.timestamp);
                        }}
                        className="border border-[#5B8FB9]/45 bg-[#5B8FB9]/10 px-1.5 py-0.2 font-mono text-[10px] font-medium text-[#F2F0EA] hover:border-[#5B8FB9]"
                      >
                        {panel.shortLabel}
                      </button>
                      {clue.timestamp !== undefined && (
                        <button
                          type="button"
                          onClick={() => {
                            playSwitchClick();
                            onJumpToClue(clue.panel, clue.timestamp);
                          }}
                          className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#E2B753] hover:underline"
                        >
                          <Clock className="h-2.5 w-2.5" />
                          {clue.timestamp.toFixed(1)}s
                        </button>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-sans text-xs font-semibold text-[#F2F0EA]">
                      {clue.label}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#7A838E]">
                      {clue.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playSwitchClick();
                      onUnpin(clue.id);
                    }}
                    aria-label={`Unpin ${clue.label}`}
                    className="shrink-0 border border-[#242930] p-1 text-[#7A838E] hover:border-[#EF4444] hover:text-[#EF4444]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-2.5 border-t border-[#242930] bg-[#0D0F12]/95 px-4 py-3">
        <p className="font-mono text-[10px] tracking-wider text-[#7A838E] uppercase">
          2–4 key clues ideal · Avoid pinning benign noise
        </p>
        {onFileVerdict && (
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onFileVerdict();
            }}
            className="flex w-full items-center justify-center gap-2 border border-[#FF4D1A] bg-[#FF4D1A] px-3 py-2 font-mono text-xs font-bold tracking-wider text-[#0A0B0D] transition-colors hover:bg-[#ff6538]"
          >
            <FileCheck2 className="h-4 w-4" />
            FILE VERDICT ({pinnedClues.length})
          </button>
        )}
      </div>
    </aside>
  );
}
