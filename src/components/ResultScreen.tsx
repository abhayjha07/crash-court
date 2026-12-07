import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { getCauseMeta, getPanelMeta, getSubsystemMeta } from '../domain/subsystems';
import {
  MAX_CAUSE_POINTS,
  MAX_PRECISION_POINTS,
  MAX_RECALL_POINTS,
  isVerdictSolved,
} from '../domain/scoring';
import type { CaseData, ClueDefinition, VerdictResult } from '../domain/types';

interface ResultScreenProps {
  caseData: CaseData;
  result: VerdictResult;
  nextCase?: CaseData;
  onInspectFaultMoment: () => void;
  onRetryCase: () => void;
  onNextCase?: () => void;
  onBackToDesk: () => void;
}

function ClueAuditCard({
  clue,
  tone,
  badgeText,
}: {
  clue: ClueDefinition;
  tone: 'emerald' | 'amber' | 'red';
  badgeText: string;
}) {
  const subsystem = getSubsystemMeta(clue.subsystem);
  const panel = getPanelMeta(clue.panel);

  const toneClasses =
    tone === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/5'
      : tone === 'amber'
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/5'
        : 'border-[#EF4444]/40 bg-[#EF4444]/5';

  const badgeClasses =
    tone === 'emerald'
      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
      : tone === 'amber'
        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]'
        : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]';

  return (
    <li className={`rounded-md border p-3.5 ${toneClasses}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {tone === 'emerald' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : tone === 'amber' ? (
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
          ) : (
            <XCircle className="h-4 w-4 text-[#EF4444]" />
          )}
          <span className="text-sm font-semibold text-[#E5E7EB]">{clue.label}</span>
        </div>
        <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeClasses}`}>
          {badgeText}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A3B8]">
        <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5">
          {subsystem.name}
        </span>
        <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5">
          {panel.shortLabel}
        </span>
        {clue.timestamp !== undefined && (
          <span className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5 font-mono tabular-nums text-[#38BDF8]">
            <Clock className="h-3 w-3" />
            {clue.timestamp.toFixed(1)}s
          </span>
        )}
      </div>

      <p className="mt-2 text-xs text-[#94A3B8]">{clue.summary}</p>
      <p className="mt-1.5 border-t border-[#1F2937]/70 pt-1.5 text-xs leading-relaxed text-[#E5E7EB]">
        {clue.explanation}
      </p>
    </li>
  );
}

export function ResultScreen({
  caseData,
  result,
  nextCase,
  onInspectFaultMoment,
  onRetryCase,
  onNextCase,
  onBackToDesk,
}: ResultScreenProps) {
  const selectedCauseMeta = getCauseMeta(result.selectedCause);
  const trueCauseMeta = getCauseMeta(result.trueCause);
  const solved = isVerdictSolved(result);

  const rankColors =
    result.rank === 'S' || result.rank === 'A'
      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
      : result.rank === 'B'
        ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
        : result.rank === 'C'
          ? 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#F59E0B]'
          : 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#EF4444]';

  const flaggedNoise = [...result.flaggedRedHerrings, ...result.extraBenignClues];

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {/* Verdict Header */}
      <section className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <div className="flex flex-col justify-between gap-6 border-b border-[#1F2937] pb-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
                {caseData.code}
              </span>
              <span className="font-mono text-xs tracking-wider text-[#94A3B8] uppercase">
                FINAL FORENSIC INVESTIGATION REPORT
              </span>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                  solved
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]'
                }`}
              >
                {solved ? 'CASE SOLVED' : 'REVIEW REQUIRED'}
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#E5E7EB]">
              {caseData.title} — Official Docket Summary
            </h1>
            <p className="text-xs text-[#94A3B8]">{caseData.location}</p>
          </div>

          <div className="flex items-center gap-4 rounded-md border border-[#1F2937] bg-[#0B0F14] px-5 py-3.5">
            <div className="text-right">
              <div className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
                Total Score
              </div>
              <div className="font-mono text-3xl font-bold tabular-nums text-[#E5E7EB]">
                {result.points.total}
                <span className="text-base font-normal text-[#94A3B8]"> / 100</span>
              </div>
            </div>
            <div className={`rounded-md border px-3.5 py-2 text-center ${rankColors}`}>
              <div className="font-mono text-xl font-bold leading-none">RANK {result.rank}</div>
              <div className="mt-1 text-[11px] font-medium whitespace-nowrap">{result.rankLabel}</div>
            </div>
          </div>
        </div>

        {/* Cause Comparison & Timestamps */}
        <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Your Verdict
            </dt>
            <dd
              className={`mt-1 text-sm font-semibold ${
                result.causeCorrect ? 'text-emerald-400' : 'text-[#EF4444]'
              }`}
            >
              {selectedCauseMeta.label} {result.causeCorrect ? '(Correct)' : '(Incorrect)'}
            </dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Official Root Cause
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[#38BDF8]">{trueCauseMeta.label}</dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Fault Onset
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F59E0B]">
              t = {caseData.faultOnsetSec.toFixed(1)}s
            </dd>
          </div>
          <div className="rounded-md border border-[#1F2937] bg-[#0B0F14] p-3">
            <dt className="text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              Crash Impact
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#EF4444]">
              t = {caseData.impactSec.toFixed(1)}s
            </dd>
          </div>
        </dl>

        {/* 3-Segment Points Breakdown Bar */}
        <div className="mt-5 space-y-2.5 rounded-md border border-[#1F2937] bg-[#0B0F14] p-4">
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Root Cause</span>
              <span className="font-mono font-semibold tabular-nums text-[#38BDF8]">
                {result.points.cause} / {MAX_CAUSE_POINTS}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Evidence Recall</span>
              <span className="font-mono font-semibold tabular-nums text-emerald-400">
                {result.points.recall} / {MAX_RECALL_POINTS}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#94A3B8]">Noise Discipline</span>
              <span className="font-mono font-semibold tabular-nums text-[#F59E0B]">
                {result.points.precision} / {MAX_PRECISION_POINTS}
              </span>
            </div>
          </div>
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-sm bg-[#11161D] ring-1 ring-[#1F2937]"
            role="img"
            aria-label={`Score breakdown: ${result.points.cause} cause, ${result.points.recall} recall, ${result.points.precision} precision out of 100`}
          >
            <div
              className="h-full bg-[#38BDF8] transition-all"
              style={{ width: `${result.points.cause}%` }}
            />
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${result.points.recall}%` }}
            />
            <div
              className="h-full bg-[#F59E0B] transition-all"
              style={{ width: `${result.points.precision}%` }}
            />
          </div>
        </div>
      </section>

      {/* Post-Verdict 3D Replay Slot + 2D Fault Review CTA */}
      <section className="rounded-lg border border-[#1F2937] bg-[#11161D] p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Box className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="text-sm font-semibold text-[#E5E7EB]">
                Post-Verdict Timeline &amp; Replay Inspection
              </h2>
              <span className="inline-flex items-center gap-1 rounded border border-[#1F2937] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                <Lock className="h-3 w-3" />
                3D REPLAY IN STEP 4
              </span>
            </div>
            <p className="font-mono text-xs tabular-nums text-[#94A3B8]">
              Fault Onset @ t = {caseData.faultOnsetSec.toFixed(1)}s → Impact @ t ={' '}
              {caseData.impactSec.toFixed(1)}s
            </p>
            <p className="text-xs text-[#94A3B8]">
              Step 4 unlocks dual-track 3D flight reconstruction with post-verdict attack markers.
              You can inspect the unlocked fault markers in the 2D workbench right now.
            </p>
          </div>
          <button
            type="button"
            onClick={onInspectFaultMoment}
            className="inline-flex shrink-0 items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/25"
          >
            <Search className="h-4 w-4" />
            Inspect Fault Moment in 2D Workspace
          </button>
        </div>
      </section>

      {/* Clue-by-Clue Forensic Audit */}
      <section aria-labelledby="forensic-audit-heading" className="space-y-4 rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <h2
          id="forensic-audit-heading"
          className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase"
        >
          Clue-by-Clue Forensic Audit
        </h2>

        {/* 1. Confirmed Primary Evidence */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-emerald-400">
            Confirmed Primary Evidence ({result.matchedPrimaryClues.length})
          </h3>
          {result.matchedPrimaryClues.length === 0 ? (
            <p className="rounded border border-[#1F2937] bg-[#0B0F14] p-3 text-xs text-[#94A3B8]">
              No primary evidence clues were pinned in this submission.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {result.matchedPrimaryClues.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="emerald"
                  badgeText="CONFIRMED PRIMARY"
                />
              ))}
            </ul>
          )}
        </div>

        {/* 2. Missed Primary Evidence */}
        <div className="space-y-2.5 pt-2">
          <h3 className="text-sm font-semibold text-[#F59E0B]">
            Missed Primary Evidence ({result.missedPrimaryClues.length})
          </h3>
          {result.missedPrimaryClues.length === 0 ? (
            <p className="rounded border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-emerald-400">
              Complete recall — you captured every primary anomaly in this flight log.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {result.missedPrimaryClues.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="amber"
                  badgeText="MISSED PRIMARY"
                />
              ))}
            </ul>
          )}
        </div>

        {/* 3. Noise / Red Herrings Flagged (only if player pinned any) */}
        {flaggedNoise.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <h3 className="text-sm font-semibold text-[#EF4444]">
              Noise / Red Herrings Flagged ({flaggedNoise.length})
            </h3>
            <ul className="space-y-2.5">
              {result.flaggedRedHerrings.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="red"
                  badgeText="RED HERRING (-7 PTS)"
                />
              ))}
              {result.extraBenignClues.map((clue) => (
                <ClueAuditCard
                  key={clue.id}
                  clue={clue}
                  tone="amber"
                  badgeText="BENIGN NOISE (-4 PTS)"
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Defender Mitigations */}
      <section aria-labelledby="mitigations-heading" className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <h2
          id="mitigations-heading"
          className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#38BDF8] uppercase"
        >
          <ShieldCheck className="h-4 w-4" />
          How a Defender Could Have Stopped This
        </h2>
        <ol className="mt-4 space-y-2.5">
          {caseData.mitigations.map((step, index) => (
            <li
              key={step}
              className="flex items-start gap-3 rounded-md border border-[#1F2937] bg-[#0B0F14] p-3.5 text-sm leading-relaxed text-[#E5E7EB]"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 font-mono text-xs font-semibold tabular-nums text-[#38BDF8]">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Footer Actions */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1F2937] pt-4">
        <button
          type="button"
          onClick={onBackToDesk}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#11161D] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:border-[#38BDF8]/50 hover:text-[#E5E7EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Case Desk
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onRetryCase}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#11161D] px-4 py-2 text-xs font-medium text-[#E5E7EB] hover:border-[#38BDF8]/50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry Case
          </button>

          {nextCase && onNextCase && (
            <button
              type="button"
              onClick={onNextCase}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-[#38BDF8] hover:bg-[#38BDF8]/30"
            >
              Next Case ({nextCase.code})
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </footer>
    </main>
  );
}
