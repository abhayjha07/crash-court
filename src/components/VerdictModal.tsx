import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, Bookmark, Clock, FileCheck2, X } from 'lucide-react';
import { CAUSES, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, CauseId, ClueDefinition } from '../domain/types';

interface VerdictModalProps {
  isOpen: boolean;
  caseData: CaseData;
  pinnedClues: readonly ClueDefinition[];
  onClose: () => void;
  onUnpinClue: (clueId: string) => void;
  onSubmitVerdict: (selectedCause: CauseId) => void;
}

export function VerdictModal({
  isOpen,
  caseData,
  pinnedClues,
  onClose,
  onUnpinClue,
  onSubmitVerdict,
}: VerdictModalProps) {
  const [selectedCause, setSelectedCause] = useState<CauseId | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const radioGroupName = useId();

  useEffect(() => {
    if (isOpen) {
      setSelectedCause(null);
    }
  }, [isOpen, caseData.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) {
      return;
    }
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCause) {
      return;
    }
    onSubmitVerdict(selectedCause);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={headingId}
      onClose={onClose}
      className="m-auto w-full max-w-2xl rounded-lg border border-[#1F2937] bg-[#11161D] p-6 text-[#E5E7EB] shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#1F2937] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
                {caseData.code}
              </span>
              <span className="font-mono text-xs text-[#94A3B8] uppercase">
                OFFICIAL VERDICT FILING
              </span>
            </div>
            <h1 id={headingId} className="mt-2 text-lg font-semibold text-[#E5E7EB]">
              Submit Root Cause &amp; Evidence Dossier
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verdict modal"
            className="rounded p-1 text-[#94A3B8] hover:bg-[#0B0F14] hover:text-[#E5E7EB]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step 1: Root Cause Selector (All 4 Causes Always Selectable) */}
        <fieldset className="space-y-2.5">
          <legend className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
            1. Select Primary Crash Cause (50 pts)
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {CAUSES.map((cause) => {
              const isSelected = selectedCause === cause.id;
              return (
                <label
                  key={cause.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-md border p-3 transition-colors ${
                    isSelected
                      ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                      : 'border-[#1F2937] bg-[#0B0F14] hover:border-[#38BDF8]/40'
                  }`}
                >
                  <input
                    type="radio"
                    name={radioGroupName}
                    value={cause.id}
                    checked={isSelected}
                    onChange={() => setSelectedCause(cause.id)}
                    className="mt-0.5 shrink-0"
                  />
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#E5E7EB]">{cause.label}</div>
                    <p className="text-xs leading-relaxed text-[#94A3B8]">{cause.summary}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Step 2: Review Pinned Evidence */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              <Bookmark className="h-3.5 w-3.5 text-[#38BDF8]" />
              2. Review Pinned Evidence ({pinnedClues.length})
            </h2>
            <span className="font-mono text-[11px] text-[#94A3B8]">
              Recall: 35 pts · Noise Discipline: 15 pts
            </span>
          </div>

          {pinnedClues.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-md border border-[#F59E0B]/50 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">No evidence clues are currently pinned.</p>
                <p className="mt-0.5 text-[#F59E0B]/90">
                  Submitting with zero clues forfeits both Evidence Recall (35 pts) and Noise
                  Discipline (15 pts). Return to the workspace to pin verified observations first.
                </p>
              </div>
            </div>
          ) : (
            <ul className="forensic-scroll max-h-44 space-y-2 overflow-y-auto rounded-md border border-[#1F2937] bg-[#0B0F14] p-2.5">
              {pinnedClues.map((clue) => {
                const sub = getSubsystemMeta(clue.subsystem);
                return (
                  <li
                    key={clue.id}
                    className="flex items-start justify-between gap-2 rounded border border-[#1F2937] bg-[#11161D] p-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-[#E5E7EB]">{clue.label}</span>
                        <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5 text-[10px] text-[#94A3B8]">
                          {sub.shortName}
                        </span>
                        {clue.timestamp !== undefined && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums text-[#38BDF8]">
                            <Clock className="h-2.5 w-2.5" />
                            {clue.timestamp.toFixed(1)}s
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#94A3B8]">{clue.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUnpinClue(clue.id)}
                      aria-label={`Remove ${clue.label} from verdict`}
                      className="shrink-0 rounded border border-[#1F2937] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#94A3B8] hover:border-[#EF4444]/50 hover:text-[#EF4444]"
                    >
                      Unpin
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#1F2937] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#1F2937] bg-[#0B0F14] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:border-[#38BDF8]/40 hover:text-[#E5E7EB]"
          >
            Return to Workbench
          </button>
          <button
            type="submit"
            disabled={!selectedCause}
            className="inline-flex items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/30 disabled:cursor-not-allowed disabled:border-[#1F2937] disabled:bg-[#0B0F14] disabled:text-[#94A3B8]/50"
          >
            <FileCheck2 className="h-4 w-4" />
            Submit Official Verdict
          </button>
        </div>
      </form>
    </dialog>
  );
}
