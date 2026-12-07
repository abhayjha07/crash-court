interface PanelQuestionBannerProps {
  question: string;
  baseline: string;
}

export function PanelQuestionBanner({ question, baseline }: PanelQuestionBannerProps) {
  const splitIdx = baseline.indexOf(' · Suspicious:');
  const normalPart = splitIdx >= 0 ? baseline.slice(0, splitIdx) : baseline;
  const suspiciousPart = splitIdx >= 0 ? baseline.slice(splitIdx + ' · '.length) : null;

  return (
    <div className="rounded-[2px] border border-[#C9B99B] border-l-4 border-l-[#B3261E] bg-[#EFE5CE] px-3 py-2.5 text-[#2B2118]">
      <div className="font-stamp text-[10px] tracking-wider text-[#6B5B4A] uppercase">
        Field Checklist Question
      </div>
      <p className="mt-0.5 font-sans text-[13px] font-semibold leading-snug text-[#2B2118]">
        {question}
      </p>
      <p className="mt-1.5 border-t border-[#D8CBB0] pt-1.5 font-mono text-[11px] leading-snug text-[#6B5B4A]">
        <span className="font-semibold text-[#6B5B4A] uppercase">Baseline: </span>
        <span>{normalPart}</span>
        {suspiciousPart && (
          <>
            <span> · </span>
            <span className="font-semibold text-[#E4572E]">{suspiciousPart}</span>
          </>
        )}
      </p>
    </div>
  );
}
