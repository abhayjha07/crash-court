import { ArrowLeft, ArrowRight } from 'lucide-react';
import { isProceduralCaseId } from '../domain/caseGenerator';
import type { CaseData } from '../domain/types';
import { CopyCaseLinkButton, SeedBadge } from './CopyCaseLinkButton';

interface CaseBriefProps {
  caseData: CaseData;
  onBackToDesk: () => void;
  onEnterWorkspace: () => void;
}

export function CaseBrief({
  caseData,
  onBackToDesk,
  onEnterWorkspace,
}: CaseBriefProps) {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToDesk}
          className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#C9B99B]/40 bg-[#231D17] px-3 py-1.5 font-mono text-xs font-medium text-[#E8DCC2] transition-colors hover:border-[#D9A441] hover:text-[#D9A441]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Desk
        </button>

        <span className="font-mono text-[11px] tracking-wider text-[#C9B99B]/80 uppercase">
          DOSSIER PREPARATION SHEET
        </span>
      </div>

      {/* Stacked Report Sheets */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-1 translate-y-1 rotate-[0.35deg] rounded-[2px] border border-[#B5A383] bg-[#D8C7A6]"
        />

        <article className="paper-surface relative z-10 rounded-[2px] border border-[#C9B99B] p-6 shadow-2xl sm:p-8">
          {/* Top Incident Stamp Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#2B2118]/20 pb-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[2px] border-2 border-[#B3261E] px-2 py-0.5 font-stamp text-xs font-bold tracking-wider text-[#B3261E] uppercase">
                  INCIDENT BRIEFING
                </span>
                <span className="rounded-[2px] border border-[#2B2118]/30 bg-[#D9A441] px-2 py-0.5 font-stamp text-xs font-bold text-[#2B2118]">
                  {caseData.code}
                </span>
                <span className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#6B5B4A] uppercase">
                  {caseData.difficulty}
                </span>
                {isProceduralCaseId(caseData.id) && (
                  <>
                    <SeedBadge seed={caseData.seed} difficulty={caseData.difficulty} />
                    <CopyCaseLinkButton
                      seed={caseData.seed}
                      difficulty={caseData.difficulty}
                      label="Copy Case Link"
                      compact
                    />
                  </>
                )}
              </div>

              <h1 className="font-stamp text-2xl tracking-wide text-[#2B2118] sm:text-3xl">
                {caseData.title}
              </h1>
            </div>

            <span className="rounded-[2px] border-2 border-[#E4572E] bg-[#E4572E]/10 px-2.5 py-1 font-stamp text-[11px] font-bold tracking-wider text-[#B63C19] uppercase">
              STATUS: PENDING INVESTIGATION
            </span>
          </div>

          {/* Crisp Typewriter Metadata Grid */}
          <dl className="mt-5 grid divide-y divide-[#C9B99B] border border-[#C9B99B] bg-[#F2E9D5] font-mono text-xs sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <div className="p-3">
              <dt className="text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                SITE
              </dt>
              <dd className="mt-1 font-semibold text-[#2B2118]">{caseData.location}</dd>
            </div>
            <div className="p-3">
              <dt className="text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                DATE
              </dt>
              <dd className="mt-1 tabular-nums font-semibold text-[#2B2118]">
                {caseData.incidentDate}
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                FLIGHT TIME
              </dt>
              <dd className="mt-1 tabular-nums font-semibold text-[#2B2118]">
                0.0s – {caseData.impactSec.toFixed(1)}s ({caseData.frames.length} frames)
              </dd>
            </div>
            <div className="p-3">
              <dt className="text-[10px] font-bold tracking-wider text-[#6B5B4A] uppercase">
                AIRCRAFT
              </dt>
              <dd className="mt-1 font-semibold text-[#2B2118]">Quadrotor UAS (4S)</dd>
            </div>
          </dl>

          {/* Mission Summary */}
          <section className="mt-6 space-y-2">
            <h2 className="font-mono text-[11px] font-bold tracking-wider text-[#6B5B4A] uppercase">
              Flight &amp; Incident Summary
            </h2>
            <p className="rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] p-4 text-sm leading-relaxed text-[#2B2118]">
              {caseData.missionSummary}
            </p>
          </section>

          {/* Handwritten Operator / Witness Statement Slip */}
          <section className="mt-6">
            <div className="rounded-[2px] border border-[#C9B99B] border-l-4 border-l-[#D9A441] bg-[#F2E9D5] p-4 shadow-xs sm:p-5">
              <div className="mb-1.5 flex items-center justify-between gap-2 border-b border-[#D8CBB0] pb-1.5">
                <h2 className="font-mono text-[10px] font-bold tracking-widest text-[#6B5B4A] uppercase">
                  WITNESS / OPERATOR STATEMENT
                </h2>
                <span className="font-mono text-[10px] text-[#6B5B4A]">
                  FIELD TRANSCRIPT
                </span>
              </div>
              <blockquote className="font-handwriting text-[1.4rem] leading-relaxed font-semibold text-[#2B2118] sm:text-[1.5rem]">
                &ldquo;{caseData.ownerStatement}&rdquo;
              </blockquote>
            </div>
          </section>

          {/* 4-Step Reminder & Primary Entry CTA */}
          <div className="mt-7 space-y-4 border-t border-[#C9B99B] pt-5">
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-[2px] border border-[#C9B99B] bg-[#EFE5CE] px-3 py-2 font-mono text-[11px] font-semibold text-[#4A3C2E]">
              <span>1. Inspect Wreckage</span>
              <span aria-hidden="true" className="text-[#B5842A]">→</span>
              <span>2. Check Telemetry</span>
              <span aria-hidden="true" className="text-[#B5842A]">→</span>
              <span>3. Pin Clues</span>
              <span aria-hidden="true" className="text-[#B5842A]">→</span>
              <span>4. File Verdict</span>
            </div>

            <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onBackToDesk}
                className="inline-flex items-center justify-center gap-1.5 rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] px-4 py-2.5 font-mono text-xs font-semibold text-[#4A3C2E] hover:border-[#2B2118] hover:text-[#2B2118]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Desk
              </button>

              <button
                type="button"
                onClick={onEnterWorkspace}
                className="inline-flex items-center justify-center gap-2.5 rounded-[2px] border-2 border-[#9E3516] bg-[#E4572E] px-6 py-3 font-stamp text-sm font-bold tracking-wider text-[#F2E9D5] shadow-md transition-colors hover:bg-[#CF4820]"
              >
                GO TO THE CRASH SITE
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </article>
      </div>

      <footer className="flex justify-center pt-2">
        <span className="rounded-[2px] border border-[#C9B99B]/35 bg-[#231D17] px-3 py-1 font-mono text-[10px] tracking-widest text-[#C9B99B] uppercase">
          SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
        </span>
      </footer>
    </main>
  );
}
