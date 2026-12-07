import { useId, useState } from 'react';
import { ArrowRight, Clock, Dices, MapPin } from 'lucide-react';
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

const FOLDER_ROTATIONS = [
  '-rotate-[0.6deg]',
  'rotate-[0.5deg]',
  '-rotate-[0.4deg]',
  'rotate-[0.6deg]',
] as const;

function PaperclipCluster({ difficulty }: { difficulty: Difficulty }) {
  const count = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
  const label = difficulty.toUpperCase();

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex -space-x-1" aria-hidden="true">
        {Array.from({ length: count }).map((_, idx) => (
          <svg
            key={idx}
            viewBox="0 0 18 30"
            className="h-6 w-3.5 text-[#5E5245] drop-shadow-xs"
            fill="none"
          >
            <path
              d="M5 9V21C5 23.7614 7.23858 26 10 26C12.7614 26 15 23.7614 15 21V7C15 4.79086 13.2091 3 11 3C8.79086 3 7 4.79086 7 7V19C7 20.6569 8.34315 22 10 22C11.6569 22 13 20.6569 13 19V9"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        ))}
      </div>
      <span className="font-mono text-[10px] font-semibold tracking-wider text-[#6B5B4A]">
        {label}
      </span>
    </div>
  );
}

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
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
      {/* Desk Header */}
      <header className="flex flex-col justify-between gap-4 border-b border-[#3A3026] pb-6 md:flex-row md:items-end">
        <div className="space-y-2">
          <p className="font-mono text-[11px] font-semibold tracking-widest text-[#D9A441] uppercase">
            UAS Crash Investigation Desk
          </p>
          <h1 className="font-stamp text-3xl tracking-wide text-[#E8DCC2] sm:text-4xl">
            ACTIVE FIELD DOSSIERS
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#C9B99B]">
            Inspect the wreckage. Verify the black-box data. File your official cause.
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-2.5 self-start rounded-[2px] border border-[#C9B99B]/40 bg-[#231D17] px-3.5 py-2 font-mono text-xs tabular-nums text-[#E8DCC2] md:self-auto">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[#D9A441]"
          />
          <span>
            {solvedCount} / {cases.length} DOSSIERS CLOSED
          </span>
        </div>
      </header>

      {/* 4 Handcrafted Manila Folders */}
      <section aria-labelledby="case-dossiers-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="case-dossiers-heading"
            className="font-mono text-xs font-semibold tracking-widest text-[#C9B99B] uppercase"
          >
            Assigned Case Files ({cases.length})
          </h2>
          <span className="font-mono text-[11px] text-[#C9B99B]/75">
            Select a folder to review the incident briefing
          </span>
        </div>

        <div className="grid gap-x-5 gap-y-8 pt-2 sm:grid-cols-2 lg:grid-cols-4">
          {cases.map((c, index) => {
            const progress = progressByCase[c.id];
            const tiltClass = FOLDER_ROTATIONS[index % FOLDER_ROTATIONS.length];

            return (
              <div key={c.id} className="relative pt-6">
                {/* Protruding Top-Left Manila Folder Tab */}
                <div
                  aria-hidden="true"
                  className={`absolute top-0 left-3 z-0 rounded-t-[2px] border border-b-0 border-[#C9B99B] bg-[#DFD1B4] px-3 py-1 font-stamp text-xs font-bold tracking-wider text-[#2B2118] transition-transform duration-200 ${tiltClass}`}
                >
                  {c.code}
                </div>

                <article
                  className={`paper-surface relative z-10 flex h-full flex-col justify-between rounded-[2px] border border-[#C9B99B] p-5 shadow-xl transition-transform duration-200 hover:rotate-0 focus-within:rotate-0 motion-reduce:rotate-0 ${tiltClass}`}
                >
                  {/* Top Edge: Paperclip Difficulty + Rubber Stamp */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 border-b border-[#D8CBB0] pb-2.5">
                      <span className="font-mono text-[10px] font-semibold tracking-wider text-[#6B5B4A] uppercase">
                        FILE {c.code}
                      </span>
                      <PaperclipCluster difficulty={c.difficulty} />
                    </div>

                    {c.code === 'CC-01' && !progress?.solved && (
                      <div>
                        <span className="inline-block rounded-[2px] border border-[#9F6F1B] bg-[#D9A441] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#2B2118] uppercase">
                          RECOMMENDED FIRST CASE · GUIDED
                        </span>
                      </div>
                    )}

                    {progress && (
                      <div className="pt-0.5">
                        {progress.solved ? (
                          <div className="inline-block -rotate-2 rounded-[2px] border-2 border-[#5E7F5A] bg-[#5E7F5A]/10 px-2 py-0.5 font-stamp text-[11px] font-bold tracking-wider text-[#3B5937] uppercase">
                            CASE CLOSED · RANK {progress.bestRank} · {progress.bestScore}/100
                          </div>
                        ) : (
                          <div className="inline-block -rotate-1 rounded-[2px] border-2 border-[#E4572E] bg-[#E4572E]/10 px-2 py-0.5 font-stamp text-[11px] font-bold tracking-wider text-[#B63C19] uppercase">
                            OPEN · {progress.bestScore}/100
                          </div>
                        )}
                      </div>
                    )}

                    <div>
                      <h3 className="font-stamp text-lg leading-snug text-[#2B2118]">
                        {c.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#4A3C2E]">
                        {c.missionSummary}
                      </p>
                    </div>

                    <dl className="space-y-1.5 border-t border-[#D8CBB0] pt-3 font-mono text-[11px] text-[#6B5B4A]">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B3261E]" />
                        <dd className="truncate text-[#2B2118]">{c.location}</dd>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#6B5B4A]" />
                        <dd className="tabular-nums text-[#2B2118]">
                          Flight: {c.flightDurationSec.toFixed(1)}s
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectCase(c.id)}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-[2px] border border-[#2B2118] bg-[#2B2118] px-3 py-2 font-mono text-xs font-semibold tracking-wider text-[#E8DCC2] uppercase transition-colors hover:border-[#E4572E] hover:bg-[#E4572E] hover:text-[#F2E9D5]"
                  >
                    Open Dossier
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </article>
              </div>
            );
          })}
        </div>
      </section>

      {/* Distinct Darker Kraft/Brass "RANDOM CASE FILE" Folder */}
      <section aria-labelledby="procedural-generator-heading" className="relative pt-6">
        <div
          aria-hidden="true"
          className="absolute top-0 left-4 z-0 rounded-t-[2px] border border-b-0 border-[#9F6F1B] bg-[#D9A441] px-3.5 py-1 font-mono text-[11px] font-bold tracking-wider text-[#2B2118] uppercase"
        >
          PROCEDURAL FILE · UNLIMITED
        </div>

        <form
          onSubmit={handleGenerateSubmit}
          className="relative z-10 rounded-[2px] border-2 border-[#B5842A] bg-[#DFCFAF] p-6 text-[#2B2118] shadow-2xl"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#B7A37C] pb-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <span className="font-mono text-[10px] font-bold tracking-widest text-[#6B5B4A] uppercase">
                Seeded Synthetic Incident Generator
              </span>
              <h2
                id="procedural-generator-heading"
                className="font-stamp text-xl tracking-wide text-[#2B2118]"
              >
                RANDOM CASE FILE
              </h2>
              <p className="text-xs text-[#4A3C2E]">
                Reproduce any deterministic incident cleanly via URL parameters (
                <code className="font-mono text-[#2B2118]">?seed=&amp;diff=</code>).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CopyCaseLinkButton seed={parsedSeed} difficulty={difficulty} />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-[2px] border border-[#9E3516] bg-[#E4572E] px-4 py-2 font-mono text-xs font-bold tracking-wider text-[#F2E9D5] uppercase transition-colors hover:bg-[#CF4820]"
              >
                Generate &amp; Open Case
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-2">
            {/* Difficulty Selector */}
            <div className="space-y-2">
              <span className="block font-mono text-[11px] font-bold tracking-wider text-[#4A3C2E] uppercase">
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
                      className={`rounded-[2px] border px-3.5 py-1.5 font-mono text-xs font-semibold uppercase transition-colors ${
                        active
                          ? 'border-[#2B2118] bg-[#2B2118] text-[#D9A441]'
                          : 'border-[#B7A37C] bg-[#F2E9D5] text-[#4A3C2E] hover:border-[#2B2118] hover:text-[#2B2118]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#4A3C2E]">{selectedDiffMeta.description}</p>
            </div>

            {/* Numeric Seed Input + Randomize */}
            <div className="space-y-2">
              <label
                htmlFor={seedFieldId}
                className="block font-mono text-[11px] font-bold tracking-wider text-[#4A3C2E] uppercase"
              >
                Case Seed ({MIN_SEED}–{MAX_SEED})
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id={seedFieldId}
                  type="number"
                  min={MIN_SEED}
                  max={MAX_SEED}
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  onBlur={() => setSeedInput(String(parsedSeed))}
                  className="w-36 rounded-[2px] border border-[#9E8B6B] bg-[#F2E9D5] px-3 py-1.5 font-mono text-sm font-semibold tabular-nums text-[#2B2118] focus:border-[#2B2118] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleRandomizeSeed}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#9E8B6B] bg-[#F2E9D5] px-3 py-1.5 font-mono text-xs font-semibold text-[#2B2118] hover:border-[#2B2118] hover:bg-[#E8DCC2]"
                >
                  <Dices className="h-3.5 w-3.5 text-[#B5842A]" />
                  Random Seed
                </button>
              </div>
              <p className="font-mono text-[11px] tabular-nums text-[#4A3C2E]">
                Active code preview: <strong className="text-[#2B2118]">GEN-{parsedSeed}-
                {difficulty === 'easy' ? 'E' : difficulty === 'medium' ? 'M' : 'H'}</strong>
              </p>
            </div>
          </div>
        </form>
      </section>

      {/* Permanent Desk Footer Stamp */}
      <footer className="flex justify-center border-t border-[#3A3026] pt-6">
        <span className="rounded-[2px] border border-[#C9B99B]/35 bg-[#231D17] px-3 py-1 font-mono text-[10px] tracking-widest text-[#C9B99B] uppercase">
          SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION
        </span>
      </footer>
    </main>
  );
}
