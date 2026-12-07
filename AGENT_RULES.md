# Crash Court — Agent & Engineering Rules

1. **Strict Scope & Step Gatekeeping**
   - Follow the 6-step roadmap in `SPEC.md` sequentially.
   - Never implement features from a future step before the current step has been reviewed and approved.

2. **Synthetic & Defensive Safety Guardrails**
   - All telemetry, coordinates, identifiers, and MAVLink logs must remain **100% synthetic**.
   - Never include real exploit tools, real vulnerability payloads, RF jamming instructions, or offensive guidance.
   - Keep the `"SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION"` badge permanently visible in the application chrome.

3. **TypeScript & Code Quality**
   - Enforce `"strict": true` and `"noUncheckedIndexedAccess": true` in `tsconfig.json`.
   - Zero `any` types and zero `@ts-ignore` / `@ts-expect-error` suppressions.
   - Keep `src/domain/` 100% pure TypeScript with **zero** imports from `react`, `react-dom`, `recharts`, `three`, or `src/components/`.
   - Keep `src/data/` strictly typed against `src/domain/types.ts` and built via pure deterministic helpers.

4. **UI & Accessibility Standards**
   - Maintain the NTSB / avionics dark slate workbench palette (`#0B0F14` base, `#11161D` panels, `#1F2937` borders, `#E5E7EB` text, `#94A3B8` muted, `#38BDF8` accent, `#F59E0B` warn, `#EF4444` critical).
   - Apply `font-mono tabular-nums` on every numeric value, coordinate, timestamp, frequency, voltage, and PWM percentage.
   - Use native semantic HTML primitives (`<dialog>`, `<table>`, `<button>`, `role="tablist"`, `<input type="range">`) with keyboard accessibility (`1–5` panel shortcuts, focus-visible rings).
   - Keep all UI copy and briefings concise, plain, and jargon-free.

5. **Verification Gate**
   - Before completing any step, run and pass:
     1. `npm run typecheck` (`tsc --noEmit`)
     2. `npm run test` (`vitest run`)
     3. `npm run build` (`vite build`)
   - All domain invariants (monotonic timestamps, cross-panel timestamp alignment, signal-to-cause physics thresholds, valid clue references) must be covered by automated Vitest assertions.
