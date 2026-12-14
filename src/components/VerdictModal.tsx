import { useModalDialog } from '../lib/useModalDialog';
import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Bookmark, Check, Clock, FileCheck2, Lock, X } from 'lucide-react';
import { CAUSES, getSubsystemMeta } from '../domain/subsystems';
import type { CaseData, CauseId, ClueDefinition } from '../domain/types';
import { playSwitchClick, playVerdictThud } from '../lib/soundFx';

interface VerdictModalProps {
  caseData: CaseData;
  pinnedClues: readonly ClueDefinition[];
  onClose: () => void;
  onUnpinClue: (clueId: string) => void;
  onOpenManual?: () => void;
  onSubmitVerdict: (selectedCause: CauseId) => void;
}

export function VerdictModal({
  caseData,
  pinnedClues,
  onClose,
  onUnpinClue,
  onOpenManual,
  onSubmitVerdict,
}: VerdictModalProps) {
  const [selectedCause, setSelectedCause] = useState<CauseId | null>(null);
  const [isLocking, setIsLocking] = useState(false);
  const dialogRef = useModalDialog();
  const lockTimerRef = useRef<number | null>(null);
  const headingId = useId();
  const radioGroupName = useId();

  useEffect(() => {
    return () => {
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
    };
  }, []);

  const handleCloseSafe = () => {
    if (isLocking) {
      return;
    }
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCause || isLocking) {
      return;
    }
    playVerdictThud();

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      onSubmitVerdict(selectedCause);
      return;
    }

    setIsLocking(true);
    const causeToSubmit = selectedCause;
    lockTimerRef.current = window.setTimeout(() => {
      lockTimerRef.current = null;
      setIsLocking(false);
      onSubmitVerdict(causeToSubmit);
    }, 380);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby={isLocking ? 'none' : 'any'}
      aria-labelledby={headingId}
      onCancel={(e) => {
        if (isLocking) {
          e.preventDefault();
        }
      }}
      onClose={handleCloseSafe}
      className="pointer-events-auto hw-scroll relative m-auto max-h-[86vh] w-[min(42rem,calc(100vw-24px))] overflow-y-auto border border-[#242930] bg-[#0D0F12]/96 p-5 text-[#F2F0EA] shadow-2xl backdrop-blur-md sm:p-6"
    >
      {/* Hardware Lock Confirmation Overlay */}
      {isLocking && (
        <div
          aria-live="assertive"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#0A0B0D]/75 backdrop-blur-xs"
        >
          <div className="animate-lock-confirm flex items-center gap-3 border-2 border-[#FF4D1A] bg-[#0D0F12] px-6 py-3 font-mono text-lg font-bold tracking-widest text-[#FF4D1A] uppercase shadow-2xl">
            <Lock className="h-5 w-5" />
            VERDICT LOCKED
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-[#242930] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="border border-[#FF4D1A]/60 bg-[#FF4D1A]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#FF4D1A]">
                {caseData.code}
              </span>
              <span className="font-mono text-[10px] font-semibold tracking-widest text-[#7A838E] uppercase">
                SYNTHETIC CASE · CHOOSE A CAUSE
              </span>
            </div>
            <h1
              id={headingId}
              className="mt-2 font-display text-xl font-bold tracking-tight text-[#F2F0EA] uppercase"
            >
              SUBMIT CASE VERDICT
            </h1>
          </div>

          <div className="flex items-center gap-2">
            {onOpenManual && (
              <button
                type="button"
                disabled={isLocking}
                onClick={() => {
                  playSwitchClick();
                  onOpenManual();
                }}
                title="Compare the 4 crash causes in Field Manual"
                className="inline-flex items-center gap-1.5 border border-[#242930] bg-[#14171C] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F2F0EA] hover:border-[#E2B753] hover:text-[#E2B753] disabled:opacity-45"
              >
                <BookOpen className="h-3.5 w-3.5 text-[#FF4D1A]" />
                <span>MANUAL [H]</span>
              </button>
            )}
            <button
              type="button"
              disabled={isLocking}
              onClick={handleCloseSafe}
              aria-label="Close verdict modal"
              className="border border-[#242930] bg-[#0A0B0D] p-1 text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA] disabled:opacity-45"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Step 1: 4 Cause Cards */}
        <fieldset disabled={isLocking} className="space-y-2.5">
          <legend className="font-mono text-[11px] font-bold tracking-wider text-[#7A838E] uppercase">
            01 / Hypothesis · Choose one cause (50 pts)
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {CAUSES.map((cause) => {
              const isSelected = selectedCause === cause.id;
              return (
                <label
                  key={cause.id}
                  className={`relative flex cursor-pointer flex-col justify-between border bg-[#0A0B0D]/90 p-3.5 transition-colors focus-within:ring-2 focus-within:ring-[#FF4D1A] ${
                    isSelected
                      ? 'border-[#FF4D1A] bg-[#FF4D1A]/8'
                      : 'border-[#242930] hover:border-[#7A838E]'
                  }`}
                >
                  <input
                    type="radio"
                    name={radioGroupName}
                    value={cause.id}
                    checked={isSelected}
                    onChange={() => {
                      playSwitchClick();
                      setSelectedCause(cause.id);
                    }}
                    className="sr-only"
                  />
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#F2F0EA] uppercase">
                        {cause.label}
                      </span>
                      {isSelected && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 bg-[#FF4D1A] px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#0A0B0D] uppercase">
                          <Check className="h-2.5 w-2.5" />
                          SELECTED
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D5DBE2]">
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
            <h2 className="flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[#7A838E] uppercase">
              <Bookmark className="h-3.5 w-3.5 text-[#E2B753]" />
              02 / Pinned observations ({pinnedClues.length})
            </h2>
            <span className="font-mono text-[10px] text-[#7A838E]">
              Coverage · 35 pts / Relevance · 15 pts
            </span>
          </div>

          <p className="text-xs text-[#bec9d4]">
            Primary observations must be a majority of your pins and a larger share than in the full file.
            Pinning every clue earns no evidence credit.
          </p>
          {pinnedClues.length === 0 ? (
            <div className="flex items-start gap-2.5 border border-[#FF4D1A]/60 bg-[#FF4D1A]/10 p-3 text-xs text-[#F2F0EA]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF4D1A]" />
              <div>
                <p className="font-semibold text-[#FF4D1A]">No clues currently pinned.</p>
                <p className="mt-0.5 text-[#7A838E]">
                  A correct guess earns 50 points. Closing a case requires a correct cause and at least 60 points. Pin observations that support your hypothesis.
                </p>
              </div>
            </div>
          ) : (
            <ul className="hw-scroll max-h-40 space-y-2 overflow-y-auto border border-[#242930] bg-[#080A0D] p-3">
              {pinnedClues.map((clue, index) => {
                const sub = getSubsystemMeta(clue.subsystem);
                return (
                  <li
                    key={clue.id}
                    className="flex items-start justify-between gap-2 border border-[#242930] bg-[#0D0F12] p-2.5"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="border border-[#E2B753]/50 bg-[#E2B753]/15 px-1.5 py-0.2 font-mono text-[10px] font-bold text-[#E2B753]">
                          #{String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-semibold text-[#F2F0EA]">{clue.label}</span>
                        <span className="border border-[#242930] bg-[#14171C] px-1.5 py-0.5 font-mono text-[10px] text-[#A6B0BC]">
                          {sub.shortName}
                        </span>
                        {clue.timestamp !== undefined && (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold tabular-nums text-[#6CA6D9]">
                            <Clock className="h-2.5 w-2.5" />
                            {clue.timestamp.toFixed(1)}s
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#D5DBE2]">{clue.summary}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isLocking}
                      onClick={() => {
                        playSwitchClick();
                        onUnpinClue(clue.id);
                      }}
                      aria-label={`Unpin ${clue.label} from verdict`}
                      className="shrink-0 border border-[#242930] bg-[#0A0B0D] px-2 py-1 font-mono text-[10px] font-semibold text-[#7A838E] hover:border-[#EF4444] hover:text-[#EF4444] disabled:opacity-45"
                    >
                      UNPIN
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#242930] pt-4">
          <button
            type="button"
            disabled={isLocking}
            onClick={handleCloseSafe}
            className="border border-[#242930] bg-[#0A0B0D] px-4 py-2 font-mono text-xs font-semibold text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA] disabled:opacity-45"
          >
            RETURN TO EVIDENCE
          </button>
          <button
            type="submit"
            disabled={!selectedCause || isLocking}
            className="inline-flex items-center gap-2 border border-[#FF4D1A] bg-[#FF4D1A] px-5 py-2 font-mono text-xs font-bold tracking-wider text-[#0A0B0D] uppercase transition-colors hover:bg-[#ff6538] disabled:cursor-not-allowed disabled:border-[#242930] disabled:bg-[#14171C] disabled:text-[#7A838E]/50"
          >
            <FileCheck2 className="h-4 w-4" />
            SUBMIT &amp; VIEW DEBRIEF
          </button>
        </div>
      </form>
    </dialog>
  );
}
