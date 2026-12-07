interface PanelQuestionBannerProps {
  question: string;
}

export function PanelQuestionBanner({ question }: PanelQuestionBannerProps) {
  return (
    <div className="rounded-[2px] border border-[#C9B99B] border-l-4 border-l-[#B3261E] bg-[#EFE5CE] px-3 py-2 text-[#2B2118]">
      <div className="font-stamp text-[10px] tracking-wider text-[#6B5B4A] uppercase">
        Field Checklist Question
      </div>
      <p className="mt-0.5 font-sans text-[13px] font-semibold leading-snug text-[#2B2118]">
        {question}
      </p>
    </div>
  );
}
