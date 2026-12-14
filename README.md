![CrashCourt — Investigate the evidence. Reconstruct the flight. Deliver your verdict.](docs/images/recorder.svg)

[![Launch CrashCourt — Live Demo](docs/images/launch.svg)](https://crashcourt.netlify.app/)

[![Netlify deployment status](https://api.netlify.com/api/v1/badges/e577edf4-6c5f-4fef-94e6-f4fbee4cf5aa/deploy-status)](https://app.netlify.com/sites/crashcourt/deploys)
[![Crash Court checks](https://github.com/abhayjha07/crash-court/actions/workflows/checks.yml/badge.svg?branch=feature%2Fcrashcourt-engineering-overhaul)](https://github.com/abhayjha07/crash-court/actions/workflows/checks.yml)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-34526b?labelColor=222a32)](tsconfig.json)
[![React 19](https://img.shields.io/badge/React-19-34526b?labelColor=222a32)](package.json)
[![Three.js r187](https://img.shields.io/badge/Three.js-r187-fab14c?labelColor=222a32)](package-lock.json)

**CrashCourt** is a browser game about investigating drone crashes. Inspect the aircraft, compare five views of its flight record and decide which observations support a root cause. Four authored incidents and a seeded generator use entirely **synthetic data**.

[Live Demo](https://crashcourt.netlify.app/) · [Run locally](#run-locally) · [First case](#ghost-drift) · [Gallery](#gallery) · [Architecture](#architecture) · [Scoring](#scoring) · [Performance](#performance) · [Tests](#verification)

![Orbiting the procedural quadcopter, revealing its internals and selecting the flight controller](docs/images/demos/inspect.gif)

*Inspection bench · Switch to X-ray to locate the flight controller. A component label tells you where to look. The flight log tells you what happened.*

## Ghost Drift

**CC-01 · Salinas Valley · 30 seconds**<br>
A survey aircraft was supposed to fly due north at 18 metres. At 19.5 seconds, its reported position and the reference track disagree by **10.85 metres**. Did the aircraft move off course, or did the reported position move first?

Choose **Ghost Drift → Start Investigation**. Compare the path with **GPS / IMU Check** (shortcut `2`). Look for a second observation that could rule out your leading explanation before you file.

### Read the recorder

![Telemetry charts following the same flight clock as the reconstructed tracks](docs/images/demos/replay.gif)

The position plot, sensor readings and replay share one playhead. Check the MAVLink log for message timing, compare vibration with motor output, then revisit the event timeline. A large value on its own can be a distraction.

<details>
<summary><strong>Evidence log</strong> · Pin a reading and jump back to its timestamp</summary>

![Scrolling to a clue, pinning it, rewinding and returning to its marker](docs/images/demos/evidence.gif)

A pin stores a clue ID. Its timestamp supplies the marker and seek target. Unpinning removes it from the submission. The same observation counts once regardless of how often you revisit it.

</details>

<details>
<summary><strong>File a verdict</strong> · Worked solution with spoilers</summary>

![Selecting the cause and submitting a one-pin verdict for review](docs/images/demos/verdict.gif)

Pin **GPS-IMU Residual Divergence** at 19.5 s only. Choose **File Verdict → GPS Spoofing → Submit & View Debrief**. The answer key awards **77/100**. The cause earns 50, one of three primary clues earns 12 and a clean selection earns 15. The debrief identifies the two missed observations.

</details>

<details>
<summary><strong>Reconstruction</strong> · Follow the divergence from onset to impact</summary>

![Returning from the debrief to scrub the reconstructed flight from 14 to 30 seconds](docs/images/demos/reconstruction.gif)

Select **Inspect Fault in Workspace**. At 14 s the tracks almost coincide. By 30 s the position gap reaches 36.26 m. **Retry Case** clears the attempt so you can test a different set of observations.

</details>

### From observation to verdict

```mermaid
flowchart TD
    A[Read case brief] --> B[Compare tracks and logs]
    B --> C[Pin observations]
    C -->|Seek to marker| B
    C --> D[Choose a cause]
    D --> E[Score cause and evidence]
    E --> F[Review missed clues and replay]
    F -->|Retry| B
```

## Gallery

| [Case desk](docs/images/case-desk.png) | [Cutaway](docs/images/cutaway.png) |
| --- | --- |
| ![Incident selector](docs/images/case-desk.png) | ![Aircraft internals](docs/images/cutaway.png) |
| [Vibration spectrum](docs/images/spectrum.png) | [Verdict review](docs/images/debrief.png) |
| ![Synthetic frequency peaks](docs/images/spectrum.png) | ![Score breakdown](docs/images/debrief.png) |

[Mobile layout](docs/images/mobile.png) · [Investigation](docs/images/investigation.png) · [Cause selection](docs/images/verdict.png) · [Reconstruction](docs/images/reconstruction.png)

## Architecture

[App](src/App.tsx) owns the active case and investigation lifecycle. The [workspace](src/components/Workspace.tsx) coordinates panels and inspection. The [domain modules](src/domain/) work with plain TypeScript data so tests can reproduce a verdict without React or a graphics context.

```mermaid
flowchart TD
    A[Authored cases] --> C[Case data]
    B[Seed generator] --> C
    C --> D[Investigation state]
    D --> E[Panels and evidence pins]
    D --> F[Replay clock and projection]
    F --> G[WebGL or SVG view]
    E --> H[Verdict scorer]
    C --> H
    H --> I[Debrief]
    I --> J[Local progress]
```

<details>
<summary><strong>Rendering and storage</strong> · What survives a reload?</summary>

The [drone](src/components/scene/ProceduralDrone.tsx) assembles the frame, circuit boards and [rotors](src/components/scene/RotorAssembly.tsx) from procedural geometry. Shared parts reduce repeated allocations. The cutaway changes material visibility and emphasis. Rotor motion follows replay time independently of the recorded motor commands.

A cached WebGL 2 capability check gates the lazy 3D scene. The [schematic](src/components/scene/Schematics.tsx) keeps the investigation usable without WebGL. Paused replay renders on demand so camera interaction can still redraw the view.

Browser `localStorage` holds progress and onboarding preferences. Pins and the open debrief live in memory. A shared case URL carries the seed and difficulty. It leaves the recipient free to reach a different verdict.

</details>

### Reproducible cases

Choose **Generate Sample Case**, seed **4821**, difficulty **Med**. Reopen the app with `?seed=4821&diff=medium`. In this version the fault begins at **16 s** and the reference track ends at **(26.63, 233.69, 0) m**. These values are [regression fixtures](src/domain/__tests__/caseGenerator.test.ts).

<details>
<summary><strong>Generation pipeline</strong> · Why the same inputs reproduce a case</summary>

```mermaid
flowchart TD
    A[Normalize seed] --> B[Cause by remainder modulo four]
    A --> C[Mix seed with difficulty]
    C --> D[Draw site and flight parameters]
    B --> E[Apply scenario rules]
    D --> E
    E --> F[Frames, messages and spectrum]
    F --> G[Timestamped clues and answer key]
```

The [generator](src/domain/caseGenerator.ts) truncates and bounds the seed to 1–999999. Consecutive seeds cycle through four causes. Easy, medium and hard add 11, 29 and 53 respectively to 97 times the seed. For this example, **4821 × 97 + 29 = 467666**.

The [PRNG](src/domain/prng.ts) mixes that input into 32 bits. Each draw advances by `0x6d2b79f5`, mixes shifts and integer products, then divides the unsigned result by 2³². Each case starts a fresh sequence. Later changes to draw order can change a shared case.

</details>

### Telemetry and replay

The [telemetry builder](src/domain/telemetryBuilder.ts) normally samples every half second and includes the endpoint. Scenario rules produce a reference position, reported GPS, attitude, altitude, motor commands and vibration. The GPS/IMU panel uses the three-dimensional distance between the reference and GPS positions as a simplified residual.

<details>
<summary><strong>Recorder math</strong> · Between samples, on screen and in the spectrum</summary>

For reference and GPS positions in metres, the recorded gap is

$$
d_i = \left\|p_{i,\mathrm{ref}}-p_{i,\mathrm{GPS}}\right\|_2
$$

[Replay](src/domain/replayMath.ts) bounds the time, locates adjacent samples by binary search and interpolates scalar channels. Angles take the shortest arc.

$$
a=\frac{t-t_0}{t_1-t_0},\quad v(t)=v_0+a(v_1-v_0)
$$

At 19.75 s, halfway between 19.5 and 20 s, the displayed gap interpolates two recorded distances. **10.85 + 0.5 × (12.50 − 10.85) = 11.675 m** before display rounding. Interpolating the positions and recomputing the distance can give a different answer.

Both tracks share one scale. Divide 15 scene units by the largest of the east span, north span, maximum height and one metre. The final reference position anchors the horizontal axes. East maps to X, up to Y and north to negative Z. Before ground clearance, the transformation is

$$
(x,y,z)=s(E-E_f, U, -(N-N_f))
$$

For a 150 m span dominating the other dimensions, 10 m north of the anchor maps to Z = −1. Small positive heights above 0.05 m get at least 0.08 scene units of clearance.

**Spectrum.** The builder places Gaussian peaks on a synthetic background with ripple. The frequency bins are independent of the 2 Hz position samples. The spectrum describes the whole case and stays fixed while scrubbing. It is not an FFT of the recorded trace.

</details>

## Scoring

A matching cause earns **50**. Closing a case requires that match and **60/100** overall. Evidence can add **35** for coverage and **15** for relevance. To earn either, primary observations must outnumber unrelated pins and their share must exceed the primary share in the complete file whenever distractors exist.

| Ghost Drift with the correct cause | Evidence credit | Total |
| --- | ---: | ---: |
| Every clue, including both distractions | 0 | 50 |
| One primary observation alone | 27 | 77 |
| Two primary observations and a red herring | 31 | 81 |
| All three primary observations alone | 50 | 100 |

The [scoring guide](docs/SCORING.md) explains the integer comparison, penalties, thresholds and alternative solutions. The [scorer](src/domain/scoring.ts) checks a selection against an answer key. It cannot judge the reasoning behind a lucky subset.

## Performance

| Measurement | Earlier | Later | Change |
| --- | ---: | ---: | --- |
| Compressed initial JavaScript | 517,191 B | 387,285 B | 25.1% smaller |
| WebGL contexts created over four cycles | 18 | 10 | Cached capability probe |
| Indexed draws in a settled pause | 7,839 | 0 | On-demand replay |

<details>
<summary><strong>Measurement conditions and trade-offs</strong></summary>

- **Startup** · [0932636 to df5ea4a](https://github.com/abhayjha07/crash-court/compare/0932636...df5ea4a) measured a fresh case desk including 3D. Moving the chart dependency off the initial path defers that cost until a panel needs it. The optional Three.js chunk still weighs about 960 kB minified and triggers a Vite warning.
- **Rendering** · [df5ea4a to f288ac6](https://github.com/abhayjha07/crash-court/compare/df5ea4a...f288ac6) used Chrome at 1100 × 760. Four desk → investigation → verdict → desk cycles alternated Ghost Drift and Blade Shear. The count includes WebGL probes. The pause measured calls to `drawElements` over roughly 1.1 seconds after settling, excluding other draw APIs.
- **Memory** · JavaScript heap after forced collection ended near 11.8 MB in both runs. Four cycles cannot establish long-term stability or GPU memory use. These are historical measurements on one setup.

</details>

## Run locally

Use Node.js 24 (the CI version), npm and Git. This command checks out the development branch shown here.

```bash
git clone --branch feature/crashcourt-engineering-overhaul https://github.com/abhayjha07/crash-court.git
cd crash-court
npm ci
npm run dev -- --host 127.0.0.1
```

Open the address Vite prints, usually `http://127.0.0.1:5173`. No account, secrets or environment file are required. Google Fonts is optional.

**Stack** · React 19, strict TypeScript, Vite 8 and Tailwind CSS 4. Recharts draws the plots. Three.js, React Three Fiber and Drei render the inspection and replay scenes. See the [manifest](package.json) and [developer guide](docs/DEVELOPMENT.md).

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run smoke
npm run smoke:webgl
```

[GitHub Actions](.github/workflows/checks.yml) runs installation, Oxlint, type checking, Vitest, production build and Chrome and Firefox schematic checks on pushes and pull requests. The **68 tests** include the original 64 plus four scoring regressions covering blanket selections, alternate evidence and generated cases.

- **Fallback** · `npm run smoke` uses installed Chrome with WebGL disabled at nine viewport sizes. For other engines run `npx playwright-core install firefox webkit`, then `BROWSER=firefox npm run smoke` or `BROWSER=webkit npm run smoke` on macOS or Linux.
- **3D** · `npm run smoke:webgl` needs Chrome with WebGL 2. It exercises three case cycles, including a return to Ghost Drift. This check runs separately from CI.
- **Production preview** · After building, run `npm run preview -- --host 127.0.0.1` and repeat the [first case](#ghost-drift).

## Limits and roadmap

All incidents, statements and measurements are fictional. The replay illustrates sampled paths. It does not model aerodynamics, impact forces or structural damage. Puzzle thresholds have no forensic certification or diagnostic validity.

Future work could version shared seeds, add visual regression checks for the two renderers and profile longer sessions on physical mobile devices.

## Credits and licensing

[abhayjha07’s CrashCourt repository](https://github.com/abhayjha07/crash-court) contains the [authored cases](src/data/handcraftedCases.ts), procedural aircraft and interface shown here. The recordings use the running application. The banner traces the synthetic CC-01 position gap.

This repository has no project license file. Contact the maintainer before redistributing the code or artwork. Third-party dependencies retain their own licenses.
