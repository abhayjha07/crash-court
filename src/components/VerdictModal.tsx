import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Bookmark, Check, Clock, FileCheck2, X } from 'lucide-react';
import { CAUSES, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, CauseId, ClueDefinition } from '../domain/types';

interface VerdictModalProps {
  isOpen: boolean;
  caseData: CaseData;
  pinnedClues: readonly ClueDefinition[];
  onClose: () => void;
  onUnpinClue: (clueId: string) => void;
  onOpenManual?: () => void;
  onSubmitVerdict: (selectedCause: CauseId) => void;
}

export function VerdictModal({
  isOpen,
  caseData,
  pinnedClues,
  onClose,
  onUnpinClue,
  onOpenManual,
  onSubmitVerdict,
}: VerdictModalProps) {
  const [selectedCause, setSelectedCause] = useState<CauseId | null>(null);
  const [isStamping, setIsStamping] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stampTimerRef = useRef<number | null>(null);
  const headingId = useId();
  const radioGroupName = useId();

  useEffect(() => {
    if (isOpen) {
      setSelectedCause(null);
      setIsStamping(false);
    }
    return () => {
      if (stampTimerRef.current !== null) {
        window.clearTimeout(stampTimerRef.current);
        stampTimerRef.current = null;
      }
    };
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

  const handleCloseSafe = () => {
    if (isStamping) {
      return;
    }
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCause || isStamping) {
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      onSubmitVerdict(selectedCause);
      return;
    }

    setIsStamping(true);
    const causeToSubmit = selectedCause;
    stampTimerRef.current = window.setTimeout(() => {
      stampTimerRef.current = null;
      setIsStamping(false);
      onSubmitVerdict(causeToSubmit);
    }, 550);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby={isStamping ? 'none' : 'any'}
      aria-labelledby={headingId}
      onCancel={(e) => {
        if (isStamping) {
          e.preventDefault();
        }
      }}
      onClose={handleCloseSafe}
      className="paper-surface relative m-auto w-[min(42rem,calc(100vw-24px))] overflow-hidden rounded-[2px] border-2 border-[#C9B99B] p-6 text-[#2B2118] shadow-2xl"
    >
      {/* Animated Rubber Stamp Overlay on Submit */}
      {isStamping && (
        <div
          aria-live="assertive"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#E8DCC2]/45 backdrop-blur-[1px]"
        >
          <div className="animate-stamp-slam rounded-[2px] border-4 border-double border-[#B3261E] bg-[#F2E9D5]/95 px-7 py-3 font-stamp text-3xl font-bold tracking-widest text-[#B3261E] shadow-2xl uppercase sm:text-4xl">
            CASE FILED
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#2B2118]/20 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[2px] border border-[#2B2118]/30 bg-[#D9A441] px-2 py-0.5 font-stamp text-xs font-bold text-[#2B2118]">
                {caseData.code}
              </span>
              <span className="font-mono text-[11px] font-bold tracking-widest text-[#B3261E] uppercase">
                OFFICIAL VERDICT FILING SHEET
              </span>
            </div>
            <h1 id={headingId} className="mt-2 font-stamp text-xl tracking-wide text-[#2B2118]">
              OFFICIAL CAUSE DETERMINATION
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {onOpenManual && (
              <button
                type="button"
                disabled={isStamping}
                onClick={onOpenManual}
                title="Compare the 4 crash causes in the Pocket Field Manual"
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#B5842A] bg-[#F3DFAD] px-2.5 py-1 font-mono text-[11px] font-bold text-[#2B2118] hover:bg-[#D9A441] disabled:opacity-45"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#2B2118]" />
                <span>Field Manual (H)</span>
              </button>
            )}
            <button
              type="button"
              disabled={isStamping}
              onClick={handleCloseSafe}
              aria-label="Close verdict modal"
              className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-1 text-[#6B5B4A] hover:border-[#B3261E] hover:text-[#B3261E] disabled:opacity-45"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Step 1: 4 Suspect-Sheet Cause Cards (2x2 Grid) */}
        <fieldset disabled={isStamping} className="space-y-2.5">
          <legend className="font-mono text-xs font-bold tracking-wider text-[#4A3C2E] uppercase">
            1. Select Primary Crash Cause (50 pts)
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {CAUSES.map((cause) => {
              const isSelected = selectedCause === cause.id;
              return (
                <label
                  key={cause.id}
                  className={`relative flex cursor-pointer flex-col justify-between rounded-[2px] bg-[#F2E9D5] p-3.5 transition-colors focus-within:ring-2 focus-within:ring-[#B3261E] ${
                    isSelected
                      ? 'border-2 border-[#B3261E] shadow-sm'
                      : 'border border-[#C9B99B] hover:border-[#2B2118]'
                  }`}
                >
                  <input
                    type="radio"
                    name={radioGroupName}
                    value={cause.id}
                    checked={isSelected}
                    onChange={() => setSelectedCause(cause.id)}
                    className="sr-only"
                  />
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-stamp text-sm font-bold text-[#2B2118]">
                        {cause.label}
                      </span>
                      {isSelected && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-[2px] border border-[#B3261E] bg-[#B3261E] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#F2E9D5] uppercase">
                          <Check className="h-2.5 w-2.5" />
                          SELECTED
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#4A3C2E]">
                      {cause.summary}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Step 2: Pinned Evidence Manifest */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-mono text-xs font-bold tracking-wider text-[#4A3C2E] uppercase">
              <Bookmark className="h-3.5 w-3.5 text-[#B5842A]" />
              2. Pinned Evidence Manifest ({pinnedClues.length})
            </h2>
            <span className="font-mono text-[11px] font-medium text-[#6B5B4A]">
              Recall: 35 pts · Noise Discipline: 15 pts
            </span>
          </div>

          {pinnedClues.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-[2px] border-2 border-[#B3261E]/70 bg-[#F2E9D5] p-3 text-xs text-[#B3261E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#E4572E]" />
              <div>
                <p className="font-semibold">No evidence clues are currently pinned.</p>
                <p className="mt-0.5 text-[#6B5B4A]">
                  Submitting with zero clues forfeits both Evidence Recall (35 pts) and Noise
                  Discipline (15 pts). Return to the workspace to pin verified observations first.
                </p>
              </div>
            </div>
          ) : (
            <ul className="paper-scroll max-h-44 space-y-2 overflow-y-auto rounded-[2px] border border-[#C9B99B] bg-[#EFE5CE] p-2.5">
              {pinnedClues.map((clue, index) => {
                const sub = getSubsystemMeta(clue.subsystem);
                return (
                  <li
                    key={clue.id}
                    className="flex items-start justify-between gap-2 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="brass-tag rounded-[2px] py-0.2 pr-1.5 font-mono text-[10px] font-bold">
                          TAG #{String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-semibold text-[#2B2118]">{clue.label}</span>
                        <span className="rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5 font-mono text-[10px] text-[#6B5B4A]">
                          {sub.shortName}
                        </span>
                        {clue.timestamp !== undefined && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tabular-nums text-[#4C6E8A]">
                            <Clock className="h-2.5 w-2.5" />
                            {clue.timestamp.toFixed(1)}s
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#4A3C2E]">{clue.summary}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isStamping}
                      onClick={() => onUnpinClue(clue.id)}
                      aria-label={`Unpin ${clue.label} from verdict`}
                      className="shrink-0 rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-2 py-1 font-mono text-[10px] font-semibold text-[#6B5B4A] hover:border-[#B3261E] hover:text-[#B3261E] disabled:opacity-45"
                    >
                      Unpin
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#C9B99B] pt-4">
          <button
            type="button"
            disabled={isStamping}
            onClick={handleCloseSafe}
            className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-4 py-2 font-mono text-xs font-semibold text-[#4A3C2E] hover:border-[#2B2118] hover:text-[#2B2118] disabled:opacity-45"
          >
            Return to Scene
          </button>
          <button
            type="submit"
            disabled={!selectedCause || isStamping}
            className="inline-flex items-center gap-2 rounded-[2px] border-2 border-[#8C1C15] bg-[#B3261E] px-5 py-2 font-stamp text-xs font-bold tracking-wider text-[#F2E9D5] uppercase transition-colors hover:bg-[#991F18] disabled:cursor-not-allowed disabled:border-[#C9B99B] disabled:bg-[#DFD1B4] disabled:text-[#6B5B4A]"
          >
            <FileCheck2 className="h-4 w-4" />
            STAMP &amp; FILE VERDICT
          </button>
        </div>
      </form>
    </dialog>
  );
}
