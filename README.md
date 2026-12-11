# Crash Court

Crash Court is a browser-based drone crash investigation game. Compare synthetic flight telemetry, pin evidence, choose one of four causes, and review a scored debrief with a trajectory replay.

Start with **Ghost Drift (CC-01)** for a guided case. No account, upload, API key, or real flight log is needed. All sites, dates, statements, and telemetry are fictional sample data. This is an educational model, not a tool for diagnosing real incidents.

## Run locally

Prerequisites: **Node.js 22.12+** (or a newer supported release) and npm. The verification environment for this pass used Node 26.6.0 and npm 11.18.0.

```bash
git clone https://github.com/abhayjha07/crash-court.git
cd crash-court
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite (normally `http://127.0.0.1:5173`). Stop the server with Ctrl+C. No `.env` file is required. Google Fonts is optional; case data and scoring run in the browser. Progress and onboarding preferences are stored locally; pinned evidence and the current debrief reset on reload.

## Reproducible walkthrough

1. Choose **01 Ghost Drift · Easy** and read the synthetic case brief.
2. Select **Start Investigation**. Open **Telemetry**, then **GPS / IMU Check** (desktop shortcut: `2`).
3. Find **GPS-IMU Residual Divergence** in the evidence log. Select **19.5s** to move the playhead, then **Pin Evidence**. Leave all other clues unpinned for this walkthrough.
4. Select **File Verdict**, choose **GPS Spoofing**, then **Submit & View Debrief**. Keyboard alternative: tab to the cause radio, press Space to select it, then Enter to submit.
5. Expect **77/100, Rank A**: cause **50/50**, evidence recall **12/35** (one of three primary clues), noise discipline **15/15**. The scenario answer is GPS Spoofing; fault onset is **14.0s** and impact **30.0s**.
6. Review the two missed primary clues. Select **Jump to Peak (30.0s)** and play the replay to compare simulated true and reported GPS paths. **Inspect Fault in Workspace** reopens the evidence; **Retry Case** clears that attempt’s pins.

The score compares the chosen cause and pinned clue IDs against an authored answer key. It does not infer a cause from uploaded telemetry. A correct cause and at least 60 points mark the case closed. Recall awards up to 35 points proportionally; noise discipline starts at 15 only with a primary clue pinned, subtracts 7 per red herring and 4 per other benign clue, and never falls below zero.

For a repeatable generated case, choose **Generate Sample Case**, retain seed **4821**, choose **Med**, and open its brief. The same seed and difficulty reproduce the same dataset. **Copy Case Link** shares those parameters, not your pins or score.

## Verify and preview production

From a fresh checkout, install the lockfile and run:

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run preview -- --host 127.0.0.1
```

Open the preview URL printed by Vite (normally `http://127.0.0.1:4173`) and repeat the walkthrough. `npm run test:watch` is available during development. A successful build writes `dist/`; no deployment is needed to review it.

## Implementation

- React, TypeScript, Vite, Tailwind CSS, Recharts, and Three.js / React Three Fiber.
- Four handcrafted cases plus deterministic seeded cases at three difficulty levels.
- Five panels: flight path, GPS/IMU consistency, MAVLink messages, vibration/motor PWM, and event timeline.
- The domain engine in `src/domain/` generates telemetry at 2 Hz and evaluates verdict choices. Its unit tests include deterministic generation, threshold separation, scoring, and replay math.
- Lazy 3D scenes include a 2D schematic fallback. Replay interpolates generated frames; it is not an aerodynamic or structural simulation. The optional 3D bundle remains comparatively large.

[Developer guide](docs/DEVELOPMENT.md) · [Technical specification](SPEC.md) · [Repository](https://github.com/abhayjha07/crash-court)

Existing captures in [docs/media](docs/media/) show the earlier interface and are retained as historical project media. Case fixtures and their explanations remain in `src/data/handcraftedCases.ts`. Hosting configuration is in `netlify.toml`; this review pass is local only.
