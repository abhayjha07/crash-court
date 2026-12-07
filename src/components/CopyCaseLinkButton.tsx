import { useEffect, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import type { Difficulty } from '../domain/types';
import { buildCaseShareUrl } from '../lib/urlSeed';

export function SeedBadge({
  seed,
  difficulty,
}: {
  seed: number;
  difficulty: Difficulty;
}) {
  return (
    <span className="inline-flex items-center rounded-[2px] border border-[#B5842A] bg-[#F3DFAD] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#2B2118]">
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

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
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
    }
  };

  return (
    <button
      type="button"
      onClick={() => {
        void handleCopy();
      }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border transition-colors ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } font-mono font-semibold ${
        copied
          ? 'border-[#5E7F5A] bg-[#5E7F5A]/15 text-[#3B5937]'
          : 'border-[#B5842A] bg-[#F2E9D5] text-[#2B2118] hover:border-[#2B2118] hover:bg-[#F3DFAD]'
      }`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-[#5E7F5A]" />
          <span>Copied</span>
        </>
      ) : (
        <>
          <Link2 className="h-3.5 w-3.5 text-[#B5842A]" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
