import { useEffect, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import type { Difficulty } from '../domain/types';
import { playSwitchClick } from '../lib/soundFx';
import { buildCaseShareUrl } from '../lib/urlSeed';

export function SeedBadge({
  seed,
  difficulty,
}: {
  seed: number;
  difficulty: Difficulty;
}) {
  return (
    <span className="inline-flex items-center border border-[#E2B753]/45 bg-[#0D0F12]/90 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#E2B753]">
      SEED #{seed} · {difficulty.toUpperCase()}
    </span>
  );
}

interface CopyCaseLinkButtonProps {
  seed: number;
  difficulty: Difficulty;
  label?: string;
  compact?: boolean;
}

export function CopyCaseLinkButton({
  seed,
  difficulty,
  label = 'Copy Share Link',
  compact = false,
}: CopyCaseLinkButtonProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    playSwitchClick();
    setCopyFailed(false);
    const shareUrl = buildCaseShareUrl(seed, difficulty);
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        ok = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
    } else {
      setCopyFailed(true);
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        className={`inline-flex shrink-0 items-center gap-1.5 border transition-colors ${
          compact ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1.5 text-xs'
        } font-mono font-medium ${
          copied
            ? 'border-[#3FB950]/70 bg-[#3FB950]/15 text-[#3FB950]'
            : 'border-[#242930] bg-[#0D0F12]/90 text-[#F2F0EA] hover:border-[#E2B753] hover:text-[#E2B753]'
        }`}
      >
        {copied ? (
          <>
            <Check className="h-3 w-3 text-[#3FB950]" />
            <span>COPIED</span>
          </>
        ) : (
          <>
            <Link2 className="h-3 w-3 text-[#7A838E]" />
            <span>{label}</span>
          </>
        )}
      </button>
      <span role="status" className="text-xs text-[#E2B753]">
        {copyFailed ? 'Case link could not be copied. Open the sample brief and copy its URL from the address bar.' : copied ? 'Case link copied.' : ''}
      </span>
    </span>
  );
}
