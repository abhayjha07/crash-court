# Development

Use the locked dependencies with `npm ci`. Run these checks before committing:

```bash
npm run typecheck
npm test
npm run build
```

Use `npm run dev -- --host 127.0.0.1` for development and `npm run preview -- --host 127.0.0.1` to inspect the production build. See the [README](../README.md) for a reproducible case walkthrough.

## Architecture and conventions

- Keep `src/domain/` pure deterministic TypeScript, without React, DOM, chart, or Three.js imports. Keep fixture data typed against `src/domain/types.ts`.
- Preserve strict TypeScript and `noUncheckedIndexedAccess`. Avoid `any` and compiler suppressions.
- Keep all cases, positions, statements, and message logs synthetic and label them in the interface. The thresholds are educational approximations.
- Use semantic controls, keyboard navigation, visible focus, and monospaced numeric readouts. Preserve the dark avionics palette and the simulation badge.
- Domain tests cover timestamp monotonicity, cross-panel alignment, signal thresholds, clue references, deterministic seeds, and scoring. Browser checks should cover case selection → brief → telemetry → pin → verdict → debrief at desktop and mobile widths, plus the 2D fallback.

## Data, media, and external resources

Handcrafted case fixtures live in `src/data/handcraftedCases.ts`; seeded cases are generated in `src/domain/caseGenerator.ts`. Preserve these fixtures when cleaning the repository. Existing screenshots in `docs/media/` document the earlier interface and are historical captures, not current acceptance evidence. Google Fonts serves the typefaces referenced in `index.html`; system fallbacks work if those requests are unavailable. There are no API keys or backend services to configure.

## Portfolio verification — 11 December 2026

- Started from a clean working tree on `codex/portfolio-polish`; origin is `https://github.com/abhayjha07/crash-court.git`.
- Copied the edited source into an isolated temporary directory with no dependencies or build output, then ran `npm ci`, `npm run typecheck`, `npm test`, and `npm run build` with Node 26.6.0 / npm 11.18.0. All checks passed: 9 test files, 42 tests. Served its production output with `npm run preview -- --host 127.0.0.1`.
- Checked the main flow in the in-app browser at 1440×900 and 390×844: case brief, GPS/IMU panel, 19.5s time jump, one evidence pin, GPS Spoofing verdict, and 77/100 debrief. Checked keyboard submission, pointer selection/submission, retry clearing pins, and the zero-evidence 50/100 review state.
- Checked sample generation with seed 4821 / medium, the labeled brief and matching URL parameters, replay time jumps/playback, and manual 2D/3D toggling. Final renderer checks showed no console errors after isolating the HTML marker portal; third-party Three.js Clock and shadow-map deprecation warnings remain. The production build warns about the optional 959 kB 3D vendor chunk.
- No service or credential blocked the app checks. The sandbox initially blocked localhost binding and npm registry access; rerunning those commands with local execution approval succeeded. Forced WebGL context loss, denied clipboard access, and a physical mobile device were not exercised; responsive checks used browser viewport overrides.
- Tracked-file review found no prompt dumps, unused starter assets, or debug logging. Retained all case fixtures and historical media. Useful rules and verification commands were moved here from `AGENT_RULES.md`; removed its agent-only approval gates and the completed implementation roadmap from `SPEC.md`.

## Replay and evidence checks

After building, run `npm run smoke` with Google Chrome installed. The script starts a local preview and opens an isolated browser with reduced motion and WebGL disabled. It exercises the schematic fallback, seed reload, evidence tabs, playback, verdict, failed save, persistence and retry. For visual checks, also use a WebGL browser and compare the two tracks in Ghost Drift at 19.5 s and at impact.

Frames normally arrive every 0.5 s. The recorder connects samples linearly, with shortest-arc interpolation for angles. The position gap is the Euclidean distance between synthetic reference and GPS positions at each sample. Between samples the displayed gap interpolates those recorded distances. There is no inertial estimator. The spectrum uses synthetic peaks and a background floor for the whole case. It is independent of the current playhead and is not an FFT of the 2 Hz trace. Camera framing, ground clearance and wreckage pose are visual approximations. The thresholds are puzzle rules.

## Scoring rationale

The 50/35/15 split is a game design choice. A correct hypothesis earns half the score. Coverage carries most of the other half to reward independent observations, with the fraction of primary clues rounded to whole points after scaling. Relevance contributes the remaining 15 only after a primary match. Following an intentional decoy costs 7 points, more than attaching a routine observation (4). Relevance cannot go below zero. The 60-point closure threshold keeps an unsupported guess and even a fully evidenced wrong cause below the line.

This is a forgiving learning exercise. One good observation can close a case alongside the correct hypothesis. Pinning everything can also pass, but cannot earn full credit in the supplied scenarios. The weights and ranks have no empirical calibration.

Run `npm run lint` for Oxlint checks. After building, `npm run smoke` checks Chrome fallback mode. Use `BROWSER=firefox npm run smoke` or `BROWSER=webkit npm run smoke` after installing the matching browser with `npx playwright-core install firefox webkit`. Use `npm run smoke:webgl` on a Chrome host with WebGL 2 for the live rendering path. Blade rotation is driven by playback time for reproducible illustrations, independent of motor command values.
