import { useId, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Dices,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { MAX_SEED, MIN_SEED, normalizeCaseSeed } from '../domain/caseGenerator';
import type { CaseData, CaseProgressRecord, Difficulty } from '../domain/types';
import { CopyCaseLinkButton } from './CopyCaseLinkButton';

interface CaseDeskProps {
  cases: readonly CaseData[];
  progressByCase: Readonly<Record<string, CaseProgressRecord>>;
  onSelectCase: (caseId: string) => void;
  onGenerateCase: (seed: number, difficulty: Difficulty) => void;
}

const DIFFICULTY_OPTIONS: ReadonlyArray<{
  id: Difficulty;
  label: string;
  description: string;
}> = [
  {
    id: 'easy',
    label: 'Easy',
    description: 'Clear primary fault signatures with zero misleading noise.',
  },
  {
    id: 'medium',
    label: 'Medium',
    description: 'Adds realistic background flight noise (gusts, voltage sag).',
  },
  {
    id: 'hard',
    label: 'Hard',
    description: 'Misleading benign red herrings requiring cross-panel verification.',
  },
];

export function CaseDesk({
  cases,
  progressByCase,
  onSelectCase,
  onGenerateCase,
}: CaseDeskProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [seedInput, setSeedInput] = useState<string>('4821');
  const seedFieldId = useId();

  const solvedCount = cases.filter((c) => progressByCase[c.id]?.solved).length;
  const parsedSeed = normalizeCaseSeed(Number(seedInput));
  const selectedDiffMeta =
    DIFFICULTY_OPTIONS.find((d) => d.id === difficulty) ?? DIFFICULTY_OPTIONS[1]!;

  const handleRandomizeSeed = () => {
    const nextSeed = Math.floor(Math.random() * MAX_SEED) + MIN_SEED;
    setSeedInput(String(nextSeed));
  };

  const handleGenerateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onGenerateCase(parsedSeed, difficulty);
  };

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      {/* Intro Banner */}
      <section className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs tracking-wider text-[#38BDF8] uppercase">
              <ShieldCheck className="h-4 w-4" />
              Defensive Avionics Forensics
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#E5E7EB]">
              Incident Investigation Desk
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#94A3B8]">
              Select a crash dossier below to inspect synchronized flight-path tracks, GPS vs IMU
              residuals, MAVLink packet logs, and motor vibration spectra. Pin verified evidence to
              build your root-cause case.
            </p>
          </div>
          <div className="shrink-0 rounded-md border border-[#1F2937] bg-[#0B0F14] px-4 py-3 text-xs text-[#94A3B8]">
            <div className="font-mono font-semibold text-[#E5E7EB]">SIMULATION NOTICE</div>
            <div className="mt-1 max-w-xs leading-relaxed">
              100% synthetic telemetry &amp; offline client-side analysis. Zero live hardware or
              external servers.
            </div>
          </div>
        </div>
      </section>

      {/* Handcrafted Cases */}
      <section aria-labelledby="case-dossiers-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h2
              id="case-dossiers-heading"
              className="text-xs font-semibold tracking-wider text-[#94A3B8] uppercase"
            >
              Active Crash Dossiers ({cases.length})
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded border border-[#1F2937] bg-[#11161D] px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#38BDF8]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {solvedCount} / {cases.length} Cases Solved
            </span>
          </div>
          <span className="font-mono text-xs text-[#94A3B8]">2 Hz Synchronized Flight Logs</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cases.map((c) => {
            const progress = progressByCase[c.id];
            const diffBadge =
              c.difficulty === 'easy'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                : c.difficulty === 'medium'
                  ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                  : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]';

            return (
              <article
                key={c.id}
                className="flex flex-col justify-between rounded-lg border border-[#1F2937] bg-[#11161D] p-5 transition-colors hover:border-[#38BDF8]/50"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#38BDF8]">
                      {c.code}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${diffBadge}`}
                    >
                      {c.difficulty}
                    </span>
                  </div>

                  {progress && (
                    <div
                      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                        progress.solved
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                          : 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]'
                      }`}
                    >
                      {progress.solved
                        ? `SOLVED · ${progress.bestScore}/100 · RANK ${progress.bestRank}`
                        : `ATTEMPTED · ${progress.bestScore}/100`}
                    </div>
                  )}

                  <div>
                    <h3 className="text-lg font-semibold text-[#E5E7EB]">{c.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">
                      {c.missionSummary}
                    </p>
                  </div>

                  <dl className="space-y-1.5 border-t border-[#1F2937] pt-3 text-xs text-[#94A3B8]">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                      <dd className="truncate">{c.location}</dd>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                      <dd className="font-mono tabular-nums">
                        Flight Duration: {c.flightDurationSec.toFixed(1)}s
                      </dd>
                    </div>
                  </dl>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectCase(c.id)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 py-2 text-sm font-medium text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/25"
                >
                  Open Investigation
                  <ArrowRight className="h-4 w-4" />
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Live Procedural Case Generator */}
      <section aria-labelledby="procedural-generator-heading">
        <form
          onSubmit={handleGenerateSubmit}
          className="rounded-lg border border-[#1F2937] bg-[#11161D] p-6"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#1F2937] pb-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#38BDF8]" />
                <h2
                  id="procedural-generator-heading"
                  className="text-base font-semibold text-[#E5E7EB]"
                >
                  Procedural Case Generator
                </h2>
                <span className="rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#38BDF8]">
                  DETERMINISTIC SEED
                </span>
              </div>
              <p className="text-xs text-[#94A3B8]">
                Generate infinite reproducible incidents (<code className="font-mono">?seed=&amp;diff=</code>)
                with zero-ambiguity forensic thresholds and shareable URLs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyCaseLinkButton seed={parsedSeed} difficulty={difficulty} />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-md border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-4 py-2 text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/30"
              >
                Generate &amp; Open Case
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {/* Difficulty Pill Selector */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold tracking-wider text-[#94A3B8] uppercase">
                Difficulty Profile
              </span>
              <div role="group" aria-label="Case difficulty" className="flex flex-wrap gap-2">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDifficulty(opt.id)}
                      aria-pressed={active}
                      className={`rounded-md border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
                          : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:border-[#38BDF8]/40 hover:text-[#E5E7EB]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#94A3B8]">{selectedDiffMeta.description}</p>
            </div>

            {/* Numeric Seed Input + Randomize */}
            <div className="space-y-2">
              <label
                htmlFor={seedFieldId}
                className="block text-xs font-semibold tracking-wider text-[#94A3B8] uppercase"
              >
                Case Seed ({MIN_SEED}–{MAX_SEED})
              </label>
              <div className="flex items-center gap-2">
                <input
                  id={seedFieldId}
                  type="number"
                  min={MIN_SEED}
                  max={MAX_SEED}
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  onBlur={() => setSeedInput(String(parsedSeed))}
                  className="w-40 rounded-md border border-[#1F2937] bg-[#0B0F14] px-3 py-1.5 font-mono text-sm tabular-nums text-[#E5E7EB]"
                />
                <button
                  type="button"
                  onClick={handleRandomizeSeed}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:border-[#38BDF8]/50 hover:text-[#38BDF8]"
                >
                  <Dices className="h-3.5 w-3.5" />
                  Random Seed
                </button>
              </div>
              <p className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                Active code preview: GEN-{parsedSeed}-
                {difficulty === 'easy' ? 'E' : difficulty === 'medium' ? 'M' : 'H'}
              </p>
            </div>
          </div>
        </form>
      </section>
    </main>
  );
}
