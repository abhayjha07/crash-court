import { ArrowLeft, ArrowRight, Calendar, Clock, FileText, MapPin, MessageSquareQuote } from 'lucide-react';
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
      <button
        type="button"
        onClick={onBackToDesk}
        className="inline-flex items-center gap-1.5 rounded border border-[#1F2937] bg-[#11161D] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Case Desk
      </button>

      <article className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2937] pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
                {caseData.code}
              </span>
              <span className="font-mono text-xs text-[#94A3B8] uppercase">
                DIFFICULTY: {caseData.difficulty}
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
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#E5E7EB]">
              {caseData.title} — Preliminary Incident Brief
            </h1>
          </div>

          <button
            type="button"
            onClick={onEnterWorkspace}
            className="inline-flex items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2.5 text-sm font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/30"
          >
            Enter Investigation Workspace
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              <MapPin className="h-3.5 w-3.5 text-[#38BDF8]" />
              Crash Site
            </dt>
            <dd className="mt-1 text-sm text-[#E5E7EB]">{caseData.location}</dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              <Calendar className="h-3.5 w-3.5 text-[#38BDF8]" />
              Incident Date
            </dt>
            <dd className="mt-1 font-mono text-sm tabular-nums text-[#E5E7EB]">
              {caseData.incidentDate}
            </dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
              Recorded Flight
            </dt>
            <dd className="mt-1 font-mono text-sm tabular-nums text-[#E5E7EB]">
              0.0s – {caseData.impactSec.toFixed(1)}s ({caseData.frames.length} frames)
            </dd>
          </div>
        </dl>

        <div className="mt-6 space-y-5">
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              <FileText className="h-3.5 w-3.5 text-[#38BDF8]" />
              Mission Summary
            </h2>
            <p className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-4 text-sm leading-relaxed text-[#E5E7EB]">
              {caseData.missionSummary}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
              <MessageSquareQuote className="h-3.5 w-3.5 text-[#F59E0B]" />
              Operator Statement
            </h2>
            <blockquote className="rounded-md border-l-2 border-[#F59E0B] bg-[#0B0F14] p-4 text-sm leading-relaxed text-[#E5E7EB]">
              &ldquo;{caseData.ownerStatement}&rdquo;
            </blockquote>
          </section>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-[#1F2937] pt-5 sm:flex-row sm:items-center">
          <p className="text-xs text-[#94A3B8]">
            Inspect all 5 sensor panels, correlate anomalies on the timeline, and pin primary
            evidence before filing your verdict.
          </p>
          <button
            type="button"
            onClick={onEnterWorkspace}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-sm font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/30"
          >
            Enter Investigation Workspace
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </article>
    </main>
  );
}
