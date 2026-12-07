interface PanelQuestionBannerProps {
  question: string;
  baseline: string;
}

export function PanelQuestionBanner({ question, baseline }: PanelQuestionBannerProps) {
  const splitIdx = baseline.indexOf(' · Suspicious:');
  const normalPart = splitIdx >= 0 ? baseline.slice(0, splitIdx) : baseline;
  const suspiciousPart = splitIdx >= 0 ? baseline.slice(splitIdx + ' · '.length) : null;

  return (
    <div className="border border-[#242930] border-l-2 border-l-[#FF4D1A] bg-[#0D0F12]/90 px-3 py-2.5 text-[#F2F0EA]">
      <div className="font-mono text-[10px] font-semibold tracking-widest text-[#7A838E] uppercase">
        RECON QUERY
      </div>
      <p className="mt-0.5 font-sans text-[13px] font-semibold leading-snug text-[#F2F0EA]">
        {question}
      </p>
      <p className="mt-1.5 border-t border-[#242930] pt-1.5 font-mono text-[11px] leading-snug text-[#7A838E]">
        <span>{normalPart}</span>
        {suspiciousPart && (
          <>
            <span> · </span>
            <span className="font-semibold text-[#FF4D1A]">{suspiciousPart}</span>
          </>
        )}
      </p>
    </div>
  );
}
