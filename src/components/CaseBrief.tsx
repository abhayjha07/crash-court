import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { isProceduralCaseId } from '../domain/caseGenerator';
import type { CaseData } from '../domain/types';
import { playSwitchClick } from '../lib/soundFx';
import { CopyCaseLinkButton, SeedBadge } from './CopyCaseLinkButton';
import { SignalScopeCanvas } from './SignalScopeCanvas';

interface CaseBriefProps {
  caseData: CaseData;
  onBackToDesk: () => void;
  onEnterWorkspace: () => void;
  onOpenManual: () => void;
}

export function CaseBrief({
  caseData,
  onBackToDesk,
  onEnterWorkspace,
  onOpenManual,
}: CaseBriefProps) {
  return (
    <main className="pointer-events-none relative z-20 flex min-h-screen flex-col justify-between px-5 pt-12 pb-5 sm:px-10 sm:pt-14 sm:pb-6">
      {/* Subtle Left-Edge Scrim Keeps Brief Crisp While Keeping Live 3D Smoking Drone Visible */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 -z-10 w-[min(680px,98vw)] bg-gradient-to-r from-[#0A0B0D]/85 via-[#0A0B0D]/45 to-transparent"
      />

      {/* Translucent Mission Brief Overlay Floating Over Live 3D Scene */}
      <article className="pointer-events-auto hw-glass hw-scroll my-auto max-h-[calc(100vh-140px)] w-full max-w-xl overflow-y-auto border border-[#242930] p-6 shadow-2xl sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242930] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSwitchClick();
                onBackToDesk();
              }}
              className="inline-flex items-center gap-1 border border-[#242930] bg-[#0A0B0D]/80 px-2.5 py-1 font-mono text-[11px] font-medium text-[#7A838E] hover:border-[#F2F0EA] hover:text-[#F2F0EA]"
            >
              <ArrowLeft className="h-3 w-3" />
              CHOOSE CASE
            </button>

            <span className="border border-[#FF4D1A]/60 bg-[#FF4D1A]/15 px-2 py-0.5 font-mono text-xs font-bold text-[#FF4D1A]">
              {caseData.code}
            </span>

            <span className="border border-[#242930] bg-[#0A0B0D]/80 px-2 py-0.5 font-mono text-[10px] tracking-wider text-[#7A838E] uppercase">
              {caseData.difficulty}
            </span>

            {isProceduralCaseId(caseData.id) && (
              <>
                <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
                <CopyCaseLinkButton
                  seed={caseData.seed}
                  difficulty={caseData.difficulty}
                  label="COPY CASE LINK"
                  compact
                />
              </>
            )}
          </div>
        </div>

        <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#F2F0EA] uppercase sm:text-3xl">
          {caseData.title.replace(/^Case\s*\d+\s*:\s*/i, '')}
        </h1>

        <p className="mt-2 text-xs text-[#E2B753]">SYNTHETIC SAMPLE CASE · Fictional site, date, statement, and telemetry.</p>

        {/* Monospace Metadata Strip */}
        <dl className="mt-4 grid grid-cols-2 gap-px border border-[#242930] bg-[#242930] font-mono text-[11px] sm:grid-cols-3">
          <div className="bg-[#0A0B0D]/90 p-2.5">
            <dt className="text-[9px] tracking-widest text-[#7A838E] uppercase">SITE</dt>
            <dd className="mt-0.5 truncate text-[#F2F0EA]">{caseData.location}</dd>
          </div>
          <div className="bg-[#0A0B0D]/90 p-2.5">
            <dt className="text-[9px] tracking-widest text-[#7A838E] uppercase">DATE</dt>
            <dd className="mt-0.5 tabular-nums text-[#F2F0EA]">{caseData.incidentDate}</dd>
          </div>
          <div className="col-span-2 bg-[#0A0B0D]/90 p-2.5 sm:col-span-1">
            <dt className="text-[9px] tracking-widest text-[#7A838E] uppercase">DURATION</dt>
            <dd className="mt-0.5 tabular-nums text-[#E2B753]">
              0.0s – {caseData.impactSec.toFixed(1)}s ({caseData.frames.length}f)
            </dd>
          </div>
        </dl>

        <p className="mt-4 text-sm leading-relaxed text-[#F2F0EA]/90">
          {caseData.missionSummary}
        </p>

        {/* Operator Statement */}
        <blockquote className="mt-4 border-l-2 border-[#E2B753] bg-[#0A0B0D]/75 px-3.5 py-3 text-xs leading-relaxed text-[#F2F0EA]/85">
          <div className="mb-1 font-mono text-[9px] tracking-widest text-[#E2B753] uppercase">
            FICTIONAL OPERATOR STATEMENT
          </div>
          &ldquo;{caseData.ownerStatement}&rdquo;
        </blockquote>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#242930] pt-4">
          <span className="font-mono text-[10px] tracking-wider text-[#7A838E]">
            01 INSPECT → 02 DATA → 03 PIN → 04 VERDICT
          </span>

          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onEnterWorkspace();
            }}
            className="inline-flex items-center gap-2 border border-[#FF4D1A] bg-[#FF4D1A] px-5 py-2.5 font-mono text-xs font-bold tracking-wider text-[#0A0B0D] transition-colors hover:bg-[#ff6538]"
          >
            START INVESTIGATION
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </article>

      {/* Bottom Edge Bar */}
      <footer className="pointer-events-auto flex flex-wrap items-end justify-between gap-3">
        <SignalScopeCanvas active={false} />

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#7A838E]">
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              onOpenManual();
            }}
            className="hw-glass inline-flex items-center gap-1.5 border px-2.5 py-1 font-semibold text-[#F2F0EA] transition-colors hover:border-[#FF4D1A] hover:text-[#FF4D1A]"
          >
            <BookOpen className="h-3 w-3 text-[#FF4D1A]" />
            <span>FIELD MANUAL [H]</span>
          </button>

          <span className="hw-glass border px-2.5 py-1 tracking-widest uppercase">
            SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
          </span>
        </div>
      </footer>
    </main>
  );
}
