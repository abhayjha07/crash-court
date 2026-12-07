import { StickyNote, X } from 'lucide-react';

interface GuidedCoachNoteProps {
  inspectedCount: number;
  isDrawerOpen: boolean;
  pinnedCount: number;
  onDismiss: () => void;
}

interface CoachStepContent {
  step: number;
  title: string;
  body: string;
}

function getCoachStep(
  inspectedCount: number,
  isDrawerOpen: boolean,
  pinnedCount: number,
): CoachStepContent {
  if (pinnedCount >= 2) {
    return {
      step: 4,
      title: 'STARTER GUIDE · 4/4',
      body: 'You have solid proof in your Evidence Bag. Click the red FILE VERDICT stamp at the top-right (open Field Manual H anytime to compare all 4 causes).',
    };
  }
  if (pinnedCount === 1) {
    return {
      step: 3,
      title: 'STARTER GUIDE · 3/4',
      body: 'First clue bagged! Check 1–2 more parts (try Flight Path 1 or Radio Log 3) to confirm your theory and pin any other matching proof.',
    };
  }
  if (isDrawerOpen || inspectedCount > 0) {
    return {
      step: 2,
      title: 'STARTER GUIDE · 2/4',
      body: 'Read the question & normal baseline at the top of the paper sheet. Spot something abnormal? Scroll to the bottom of the sheet and click Pin Evidence.',
    };
  }
  return {
    step: 1,
    title: 'STARTER GUIDE · 1/4',
    body: 'Click any pulsing orange part on the wrecked drone—start with the GPS Module on top (or press 2).',
  };
}

export function GuidedCoachNote({
  inspectedCount,
  isDrawerOpen,
  pinnedCount,
  onDismiss,
}: GuidedCoachNoteProps) {
  const current = getCoachStep(inspectedCount, isDrawerOpen, pinnedCount);

  return (
    <aside
      aria-label="Case 01 Guided Walkthrough Note"
      aria-live="polite"
      className="pointer-events-auto relative max-w-sm rounded-[2px] border border-[#B5842A] bg-[#F5E7BC] p-3.5 text-[#2B2118] shadow-xl"
    >
      {/* Subtle Masking-Tape Accent Strip */}
      <span
        aria-hidden="true"
        className="absolute -top-2 left-1/2 h-3.5 w-16 -translate-x-1/2 -rotate-1 rounded-[1px] border border-[#C9B99B]/80 bg-[#E8DCC2]/90 shadow-xs"
      />

      <div className="flex items-center justify-between gap-3 border-b border-[#D6BE82] pb-1.5">
        <div className="flex items-center gap-1.5">
          <StickyNote className="h-3.5 w-3.5 shrink-0 text-[#E4572E]" />
          <span className="font-stamp text-[11px] font-bold tracking-wider text-[#2B2118] uppercase">
            {current.title}
          </span>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9A860] bg-[#EFE5CE] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#6B5B4A] hover:border-[#2B2118] hover:text-[#2B2118]"
        >
          <X className="h-2.5 w-2.5" />
          Skip Guide
        </button>
      </div>

      <p className="mt-2 font-sans text-xs leading-relaxed text-[#2B2118]">{current.body}</p>

      <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((stepNum) => (
          <span
            key={stepNum}
            className={`h-1 flex-1 rounded-[1px] ${
              stepNum < current.step
                ? 'bg-[#5E7F5A]'
                : stepNum === current.step
                  ? 'bg-[#E4572E]'
                  : 'bg-[#D6BE82]'
            }`}
          />
        ))}
      </div>
    </aside>
  );
}
