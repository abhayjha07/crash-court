import { X } from 'lucide-react';
import { playSwitchClick } from '../lib/soundFx';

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
      title: 'GUIDE 4/4',
      body: 'Proof logged. Click FILE VERDICT at top-right (or press H for the 4-cause reference).',
    };
  }
  if (pinnedCount === 1) {
    return {
      step: 3,
      title: 'GUIDE 3/4',
      body: '1st clue pinned. Check Flight Path [1] or Radio Log [3] to confirm and bag matching anomalies.',
    };
  }
  if (isDrawerOpen || inspectedCount > 0) {
    return {
      step: 2,
      title: 'GUIDE 2/4',
      body: 'Check the Normal vs Suspicious baseline above the graph. Scroll down and click Pin Evidence on anomalies.',
    };
  }
  return {
    step: 1,
    title: 'GUIDE 1/4',
    body: 'Click any pulsing orange subsystem on the drone—start with GPS Module on top (or press 2).',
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
      aria-label="Case 01 Guided Walkthrough"
      aria-live="polite"
      className="pointer-events-auto hw-glass w-[min(320px,calc(100vw-24px))] border border-[#242930] border-l-2 border-l-[#FF4D1A] p-3 text-[#F2F0EA]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold tracking-widest text-[#FF4D1A] uppercase">
          {current.title}
        </span>

        <button
          type="button"
          onClick={() => {
            playSwitchClick();
            onDismiss();
          }}
          className="inline-flex items-center gap-1 font-mono text-[10px] text-[#7A838E] hover:text-[#F2F0EA]"
        >
          <X className="h-2.5 w-2.5" />
          Skip
        </button>
      </div>

      <p className="mt-1.5 text-xs leading-snug text-[#F2F0EA]/90">{current.body}</p>

      <div className="mt-2 flex items-center gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((stepNum) => (
          <span
            key={stepNum}
            className={`h-0.5 flex-1 ${
              stepNum < current.step
                ? 'bg-[#3FB950]'
                : stepNum === current.step
                  ? 'bg-[#FF4D1A]'
                  : 'bg-[#242930]'
            }`}
          />
        ))}
      </div>
    </aside>
  );
}
