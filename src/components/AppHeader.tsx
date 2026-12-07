import { FlaskConical, Radar } from 'lucide-react';

export function AppHeader() {
  return (
    <header className="border-b border-[#1F2937] bg-[#11161D]">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]">
            <Radar className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold tracking-wider text-[#E5E7EB]">
                CRASH COURT
              </span>
              <span className="rounded border border-[#1F2937] bg-[#0B0F14] px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                UAS FORENSIC WORKBENCH
              </span>
            </div>
          </div>
        </div>

        <div
          className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1 font-mono text-[11px] font-medium tracking-wide text-[#F59E0B]"
          title="All flight telemetry and crash cases in Crash Court are 100% synthetic."
        >
          <FlaskConical className="h-3.5 w-3.5 shrink-0" />
          <span>SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION</span>
        </div>
      </div>
    </header>
  );
}
