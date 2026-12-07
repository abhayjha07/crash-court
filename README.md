<div align="center">

<p><code>BLACK-BOX RECON TERMINAL · SYNTHETIC AVIONICS TELEMETRY · STATIC CLIENT SPA</code></p>

# CRASH COURT

### *Every Crash Leaves Evidence. Every Signal Tells a Story.*

An interactive aviation incident investigation simulator where players reconstruct synthetic drone failures using 2 Hz flight telemetry, multi-subsystem forensic signatures, and synchronized 3D trajectory replay.

[![Live Terminal](https://img.shields.io/badge/LIVE_TERMINAL-crashcourt.netlify.app-FF4D1A?style=flat-square&logo=netlify&logoColor=white)](https://crashcourt.netlify.app/)
[![React](https://img.shields.io/badge/React-19.3-1F2937?style=flat-square&logo=react&logoColor=6CA6D9)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9%20Strict-1F2937?style=flat-square&logo=typescript&logoColor=6CA6D9)](tsconfig.json)
[![Three.js](https://img.shields.io/badge/Three.js-0.187%20%2F%20R3F%209-1F2937?style=flat-square&logo=threedotjs&logoColor=E2B753)](vite.config.ts)
[![Recharts](https://img.shields.io/badge/Recharts-3.11-1F2937?style=flat-square)](package.json)
[![Vitest](https://img.shields.io/badge/Vitest-5.1-1F2937?style=flat-square&logo=vitest&logoColor=3FB950)](package.json)
[![Simulation](https://img.shields.io/badge/Telemetry-100%25%20Synthetic-7F1D1D?style=flat-square)](#synthetic-data--educational-safety-notice)

<p><strong>Launch Live Simulation:</strong> <a href="https://crashcourt.netlify.app/">https://crashcourt.netlify.app/</a></p>

[Live Demo](https://crashcourt.netlify.app/) · [What Is Crash Court?](#what-is-crash-court) · [How to Play](#how-to-play) · [Crash Signatures](#the-four-synthetic-crash-signatures) · [Architecture](#system-architecture) · [Screenshots](#screenshots--3d-replay-gif) · [Local Development](#local-development) · [Deployment](#free-deployment)

</div>

---

## Synthetic Data & Educational Safety Notice

> **SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION ONLY**
>
> - All drone incidents, coordinates, MAVLink logs, vibration spectra, and root-cause dossiers in Crash Court are **100% synthetic** datasets computed deterministically in the browser.
> - This project is built strictly for **defensive anomaly detection and aviation/cybersecurity education**.
> - It is **not** a real-world attack toolkit and contains **no** instructions, RF targeting parameters, exploit code, or operational guidance for interfering with aircraft or flight controllers.
> - Forensic thresholds are simplified educational models; findings inside this simulator must never be interpreted as diagnostic proof of any real-world incident or production hardware vulnerability.

---

## What Is Crash Court?

**Crash Court** combines flight-data analysis, digital forensics, and interactive visualization into a zero-backend incident reconstruction workbench. Instead of presenting passive multiple-choice trivia, each case challenges the investigator to correlate quantitative signals across five independent black-box views:

- **Multi-Sensor Telemetry Correlation** — Compare ground-truth IMU kinematics, GPS position fixes, barometric altitude, MAVLink authentication records, and motor PWM / FFT vibration data.
- **Interactive Wreckage Inspection** — Inspect damaged quadcopter hardware in a procedural Three.js diorama with clickable subsystems, X-Ray chassis transparency, and smooth camera presets (with an automatic 2D schematic fallback).
- **Synchronized Timeline Reconstruction** — Scrub through `0.5 s` telemetry frames at `0.5×`, `1×`, or `2×` speed while watching avionics readouts, oscilloscope traces, and flight paths update in lockstep.
- **Anti-Gaming Evidence Scoring** — Pin primary anomalies to the evidence bag while filtering out benign flight noise and difficulty-scaled red herrings.
- **Post-Verdict Debrief** — Filing a verdict unlocks true-vs-GPS dual-path 3D markers, clue-by-clue audit explanations, and defensive engineering mitigations.

**Who benefits from Crash Court?**
Software engineering students, digital forensics learners, UAV/aviation enthusiasts, robotics hobbyists, and cybersecurity educators demonstrating defense-in-depth telemetry cross-checks.

---

## How to Play

Investigate **4 handcrafted case dossiers** (`CC-01` through `CC-04`) or launch a **seeded procedural scenario** across `Easy`, `Medium`, and `Hard` difficulty levels:

1. **Select a Case & Difficulty (`CaseDesk` -> `CaseBrief`)** — Pick a handcrafted dossier or configure a deterministic seed (`1`–`999999`) and difficulty tier, review mission context and operator statements, then deploy to the crash perimeter.
2. **Inspect the Aircraft (`Workspace`)** — Orbit the 3D wreckage, click pulsing orange subsystems directly on the airframe (or use the bottom hardware strip), toggle **X-Ray**, and check live signal activity.
3. **Examine the Five Evidence Panels** — Open drawers `1`–`5`, read each panel's **Recon Query** and **Normal vs. Suspicious** baseline banner, and inspect plotted sensor discrepancies.
4. **Scrub the Timeline & Pin Evidence** — Play or drag the flight scrubber across critical moments, jump directly from event timestamps, and click **Pin Evidence** on anomalies while leaving routine flight noise unpinned.
5. **Submit Verdict & Review Replay (`VerdictModal` -> `ResultScreen`)** — File your selected root cause to receive a 100-point rubric audit (`Root Cause 50`, `Recall 35`, `Noise Discipline 15`), defensive mitigations, and unlocked 3D trajectory callout pins.

### Keyboard Shortcuts

| Key | Scope | Action |
| :--- | :--- | :--- |
| `1` – `5` | Workspace | Open or switch between the five evidence drawers (`Flight Path`, `GPS / IMU Check`, `MAVLink Log`, `Vibration / PWM`, `Timeline`) |
| `Space` | Workspace | Play or pause flight timeline playback |
| `X` | Workspace (`3D Wreckage`) | Toggle X-Ray frame cutaway transparency |
| `R` | Active `3D` View | Reset orbital camera to site overview |
| `H` | Global | Open or close the Pocket Field Manual (`FieldManualModal`) |
| `Esc` | Workspace / Modals | Close active drawer, evidence bag overlay, or open `<dialog>` modal |

---

## The Four Synthetic Crash Signatures

All four root-cause categories are implemented across both `HANDCRAFTED_CASES` (`src/data/handcraftedCases.ts`) and `generateCase()` (`src/domain/caseGenerator.ts`), with strict quantitative boundaries verified by `detectTriggeredFaultSignatures()` in `src/domain/forensicThresholds.ts`.

| Cause (`CauseId`) | Primary Forensic Evidence (Code Thresholds) | Benign Decoy Separation & Red Herrings | Defensive Interpretation & Mitigations |
| :--- | :--- | :--- | :--- |
| **GPS Spoofing**<br>(`gps_spoofing`)<br>*`CC-01: Ghost Drift`* | Smooth `gpsPos` & `gpsAltM` drift away from `truePos` / `baroAltM`; `maxGpsImuResidualM >= 10.0 m` and `maxAltDivergenceM >= 4.5 m`. MAVLink `seq` remains valid and FFT nominal (`< 0.25 g`). | Non-spoofing cases cap GPS–IMU divergence at `<= 2.2 m` (`SPOOF_BENIGN_MAX_RESIDUAL_M`) and altitude split `< 1.8 m`. `Hard` decoys include brief `< 2.2 m` GNSS multipath bounces that self-clear. | Enable EKF GPS-vs-IMU innovation gating, cross-check GNSS altitude against barometric pressure, and monitor multi-constellation consistency. |
| **Command Injection**<br>(`command_injection`)<br>*`CC-02: Rogue Override`* | Tight GPS–IMU lock (`< 1 m`) followed by sudden uncommanded `SET_MODE` / `SET_ATTITUDE_TARGET` maneuver; `anomalousAuthMessageCount >= 2` (`!signed`, `!signatureValid`, or `duplicateSeq`). | All other causes contain `0` anomalous MAVLink frames. `Hard` decoys include RF RSSI dips (`-82 dBm`) and delayed ACKs whose cryptographic signature and `seq` monotonicity remain intact. | Enforce MAVLink2 cryptographic signing, reject unsigned override commands, whitelist authorized `SYSID_MYGCS` sources, and enforce monotonic replay windows. |
| **Mechanical Fault**<br>(`mechanical_fault`)<br>*`CC-03: Blade Shear`* | Sharp rotor 1x/2x RPM harmonic resonance inside `115–180 Hz` with `fftPeakMagnitudeG >= 0.85 g` paired with single-motor saturation (`maxMotorPwmPct >= 97%`) and tight GPS–IMU agreement. | Benign wind gusts peak at `<= 0.42 g` around `45 Hz` (`MECH_BENIGN_MAX_FFT_G`) with symmetric motor PWM `<= 86%`. | Perform pre-flight rotor/hub crack inspections, configure `> 95%` single-motor PWM saturation alarms, and maintain obstacle standoff buffers. |
| **Sensor Attack**<br>(`sensor_attack`)<br>*`CC-04: Phantom Roll`* | MEMS gyro aliasing signature: high energy aliased into the `8–28 Hz` control band (`aliasBandPeakG >= 0.75 g`), clean `115–180 Hz` RPM band (`<= 0.40 g`), `maxGyroAccelDeltaDeg >= 18.0°`, and asymmetric counter-steering (`< 97%` PWM). | Benign dynamic turbulence caps `aliasBandPeakG <= 0.35 g` and `maxGyroAccelDeltaDeg <= 6.5°`. Climb-current battery dips (`0.4 V` sag) serve as power red herrings. | Deploy dual-IMU sensor redundancy from distinct MEMS families with attitude voting, physical stack vibration damping, and gyro-vs-accelerometer consistency checks. |

---

## Investigation Evidence System

Investigators can inspect subsystems directly on the drone (or via the hardware selector strip), opening synchronized telemetry panels inside `Workspace`:

| Panel Key | Subsystem Focus | Signals Inspected (`src/components/panels/`) | Corroboration Role |
| :--- | :--- | :--- | :--- |
| `[1]` **Flight Path & Altitude** | GNSS / Baro | 2D ENU trajectory (`truePos` vs. `gpsPos`) + Barometric vs. GPS altitude Recharts profile | Confirms spatial drift vs. sudden physical dive or roll off course |
| `[2]` **GPS & IMU Check** | GPS Module / FC & IMU | EKF position residual (with `2.5 m` nominal limit line), IMU vs. GPS velocity, `gyroAccelDeltaDeg` chart | Separates GNSS spoofing (`> 10 m` gap) from MEMS gyro divergence (`>= 18°` delta) |
| `[3]` **MAVLink Message Log** | Telemetry Radio | Searchable packet table with anomaly filter inspecting `signed`, `signatureValid`, `duplicateSeq`, `sysid` | Proves or rules out unauthorized command injection vs. benign RF fade |
| `[4]` **Vibration & Motor PWM** | Propellers & Motors | Frame FFT bar spectrum (`8–340 Hz`) + live `M1–M4` PWM meters (`95%` saturation marker) | Distinguishes `115–180 Hz` blade faults from `8–28 Hz` aliased control-band spikes |
| `[5]` **Event Timeline** | Battery & Full Bus | Timestamped FC state transitions (`info`, `warn`, `critical`), clickable time-jump pins, clue correlation | Establishes chronological causality between fault onset, alarms, and impact |

Every panel opens with `PanelQuestionBanner`, stating one diagnostic question alongside a **Normal vs. Suspicious** baseline threshold before reading charts. Primary anomalies and red herrings are pinned to `EvidencePinboard`, which computes scores cleanly against `evaluateVerdict()`.

---

## Interactive Replay and 3D Visualization

`SceneContainer` orchestrates a persistent Three.js canvas (`CrashSceneCanvas.tsx`, dynamically imported via `React.lazy`) across three operating modes:

- **Attract Mode (`CaseDesk` & `CaseBrief`)** — Renders the currently previewed wreck on a wireframe LiDAR terrain mesh with an animated GLSL ground sweep shader (`CrashDiorama.tsx`), flickering point-light glow (`crashFlicker.ts`), `68` volumetric smoke particles, `22` electrical sparks, and ambient dust (`CrashEffects.tsx`).
- **Wreckage Inspection (`Workspace`)** — Enables bidirectional clicking between 3D subsystems and 2D telemetry drawers, smooth `CameraRig` focus transitions, inspection completion rings, and **X-Ray** structural transparency (`ProceduralDrone.tsx`).
- **Flight Replay (`Workspace` Replay & `ResultScreen`)** — Plays interpolated `2 Hz` frames at `60 fps` (`interpolateTelemetryFrame`), projecting ground-truth IMU (`truePoints`, amber-brass) vs. reported GPS (`gpsPoints`, steel blue / hardware orange) trajectories in Y-up scene coordinates with optional drone follow-camera.
- **Strict Post-Verdict Marker Gating** — `buildPostVerdictMarkers()` outputs `ONSET`, `PEAK`, and `IMPACT` callout pins and the `> 2.0 m` GPS–IMU divergence tether only when `showVerdictMarkers === true` (strictly locked until after verdict submission).
- **Zero-Crash WebGL Fallbacks** — Probe detection (`isWebGLAvailable()`), WebGL `webglcontextlost` listeners, a React error boundary, and a manual `2D` toggle fall back cleanly to `AnimatedTopoRadar2D`, a 2D SVG drone component diagram, or `ReplaySchematic2D`.

> **Visual vs. Simulation Boundary:** All 3D flight replay motion interpolates mathematical state vectors (`replayMath.ts`) built deterministically for visual investigation—it is not an aerodynamic, CFD, or structural physics simulation.

---

## Engineering Highlights

> **Core Architecture Decision: Deterministic Pure-TS Domain Engine Separated from UI & 3D Rendering**
>
> Everything inside [`src/domain/`](src/domain/) contains zero React, DOM, Recharts, WebGL, or `Math.random()` dependencies. Telemetry builders, Mulberry32 PRNG, trajectory projection, threshold classifiers, and verdict scoring are pure TypeScript functions that execute identically in Node (Vitest) and Chromium.

- **Client-Side Only · Zero Backend** — All telemetry generation, URL state hydration, onboarding flags, and solved-case progress (`localStorage` keys `crash_court_progress_v1`, `crash_court_onboarding_v1`, `crash_court_audio_v1`) run strictly in-browser.
- **Strict TypeScript Configuration** — Enforces `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noImplicitAny": true`, `"noUnusedLocals": true`, and `"noUnusedParameters": true` ([tsconfig.json](tsconfig.json)).
- **Seeded Procedural Generation (Mulberry32)** — `createPrng()` (`src/domain/prng.ts`) mixes seeds via `normalizeSeed()` so `(seed, difficulty)` reproduces bit-for-bit identical cases across browsers.
- **Forensic Non-Ambiguity Invariants** — Every generated case is mathematically bounded so benign decoys never cross primary fault bands (`detectTriggeredFaultSignatures(caseData)` triggers only `[caseData.trueCause]`).
- **Shareable Seed URLs** — Procedural scenarios synchronize query parameters (`?seed=4821&diff=hard`) cleanly through `parseCaseQuery()`, `buildCaseShareUrl()`, and `syncUrlToCase()` (`src/lib/urlSeed.ts`).
- **Zero-Preload Lazy 3D Bundle** — Rolldown manual chunk groups (`vendor-react`, `vendor-charts`, `vendor-3d`) isolate Three.js into an async chunk loaded via `React.lazy()`, keeping `dist/index.html` free of `vendor-3d` `<link rel="modulepreload">` tags.
- **Zero-Dependency Procedural Web Audio** — `src/lib/soundFx.ts` synthesizes tactile hardware clicks, pin snaps, inspect pings, verdict chimes, and optional low-level recon noise via the Web Audio API without external audio files.
- **Automated Verification** — Unit and 81-case procedural stress tests run in Node under Vitest (`npm run test`) alongside strict TypeScript validation (`npm run typecheck`).

---

## System Architecture

```mermaid
flowchart TB
  subgraph UI["React Presentation & Telemetry UI (src/components/)"]
    AppShell["App.tsx (Screen Router & HUD State)"]
    Desk["CaseDesk.tsx & CaseBrief.tsx"]
    Work["Workspace.tsx & Panels 1–5 (panels/)"]
    Manual["FieldManualModal.tsx & GuidedCoachNote.tsx"]
    Verdict["VerdictModal.tsx & ResultScreen.tsx"]
  end

  subgraph Vis["Interactive 3D / 2D Scene Layer (src/components/scene/)"]
    SceneGate["SceneContainer.tsx (React.lazy + ErrorBoundary + WebGL Probe)"]
    Canvas3D["CrashSceneCanvas.tsx (Lazy vendor-3d Chunk)"]
    Diorama["CrashDiorama.tsx + ProceduralDrone.tsx + CrashEffects.tsx"]
    Replay3D["FlightReplayLayer.tsx (Post-Verdict Markers Gated)"]
    Fallback2D["AnimatedTopoRadar2D / 2D Schematic / ReplaySchematic2D"]
  end

  subgraph Lib["Browser Adapters & Playback (src/lib/)"]
    Playback["useFlightPlayback.ts (60 fps clock)"]
    Storage["progressStorage.ts & onboardingStorage.ts"]
    UrlAudio["urlSeed.ts, soundFx.ts, webgl.ts"]
  end

  subgraph Data["Static Cases (src/data/)"]
    Cases["handcraftedCases.ts (CC-01 through CC-04)"]
  end

  subgraph Domain["Pure Deterministic Domain Engine (src/domain/) — Zero DOM/React"]
    Types["types.ts & subsystems.ts"]
    PRNG["prng.ts (Mulberry32) & telemetryBuilder.ts"]
    Gen["caseGenerator.ts (Easy / Medium / Hard)"]
    Thresh["forensicThresholds.ts (Non-Ambiguity Classifier)"]
    ReplayMath["replayMath.ts & scenePresets.ts"]
    Score["scoring.ts (100-pt Anti-Gaming Rubric)"]
  end

  AppShell --> Desk
  AppShell --> Work
  AppShell --> Manual
  AppShell --> Verdict
  AppShell --> SceneGate
  AppShell --> Lib

  Desk --> Cases
  Desk --> Gen
  Work --> ReplayMath
  Verdict --> Score
  Verdict --> SceneGate

  SceneGate -->|"WebGL OK"| Canvas3D
  SceneGate -->|"Fallback / 2D Toggle"| Fallback2D
  Canvas3D --> Diorama
  Canvas3D --> Replay3D
  Replay3D -->|"showVerdictMarkers"| ReplayMath

  Gen --> PRNG
  Gen --> Types
  Cases --> Types
  Thresh --> Types
  Score --> Types
```

---

## Screenshots & 3D Replay GIF

The following captures in `docs/media/` were rendered directly from Crash Court's live WebGL2 production build (`1280×800`).

### 1. Live Black-Box Recon Terminal (`CaseDesk`)

![Crash Court Home Terminal with Live 3D Wreckage and Oscilloscope](docs/media/home-recon.png)

*Active `'attract'` 3D crash perimeter displaying wireframe topographic elevation, expanding LiDAR ring sweep, particle smoke/ember glow, real-time azimuth tape, live signal scope (`180×42`), and the case docket selector.*

### 2. Investigation Workspace & Telemetry Drawer (`CC-01: Ghost Drift`)

![Crash Court Workspace with Highlighted GPS Module and Residual Chart](docs/media/workspace-drawer.png)

*Focused GNSS receiver inspection in 3D alongside `GUIDE 2/4` walkthrough, Recon Query banner, Normal-vs-Suspicious baseline guidance, live EKF residual metrics, and synchronized `t = 18.0s` Recharts plot.*

### 3. Post-Verdict Score Audit & 3D Flight Reconstruction (`ResultScreen`)

![Crash Court Post-Verdict Score Breakdown and 3D Dual-Path Trajectory](docs/media/post-verdict-replay.png)

*Verdict audit card (`RANK A · 77 / 100`) paired with the unlocked post-verdict 3D trajectory replay showing True IMU vs. Reported GPS path divergence and `PEAK · 30.0s` callout marker.*

### Optional 3D Incident Replay GIF

<!-- Optional animated capture placeholder: record a live replay clip locally and export docs/media/replay-demo.gif -->
*Animated GIF (`docs/media/replay-demo.gif`) is not currently committed (`ffmpeg` is not installed in the build environment). To record one locally on macOS:*

```bash
# 1. Start Crash Court locally
npm run dev

# 2. Press Cmd + Shift + 5 on macOS to capture a screenshot or 6–10s Replay screen recording (.mov)
# 3. Convert the recording into a palette-optimized GIF using ffmpeg:
mkdir -p docs/media
ffmpeg -i ~/Desktop/replay-recording.mov \
  -vf "fps=14,scale=900:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse" \
  docs/media/replay-demo.gif
```

---

## Technology Stack

Verified directly against [package.json](package.json), [vite.config.ts](vite.config.ts), and [netlify.toml](netlify.toml):

| Category | Packages & Versions (`package.json`) | Purpose |
| :--- | :--- | :--- |
| **UI Framework** | `react` (`^19.3.1`), `react-dom` (`^19.3.1`), `lucide-react` (`^1.88.0`) | Component UI, accessible `<dialog>` modals, hardware iconography |
| **Language** | `typescript` (`^5.9.3`) | Strict static typing (`strict`, `noUncheckedIndexedAccess`, zero `any`) |
| **Build & Styling** | `@vitejs/plugin-react` (`^5.1.4`), `@tailwindcss/vite` (`^4.3.5`), `tailwindcss` (`^4.3.5`) | Bundling, relative `./` asset output, Rolldown chunk splitting, utility styling |
| **2D Telemetry** | `recharts` (`^3.11.3`) | Synchronized altitude, GPS–IMU residual, gyro delta, and FFT vibration charts |
| **3D Rendering** | `three` (`^0.187.0`), `@react-three/fiber` (`^9.8.2`), `@react-three/drei` (`^10.7.9`), `@types/three` (`^0.187.0`) | Procedural quadcopter, LiDAR shader terrain, smoke/spark FX, camera rig, flight trails |
| **Testing** | `vitest` (`^5.1.2`) | Node-based deterministic domain, threshold, replay math, scoring, and helper tests |
| **Deployment** | [netlify.toml](netlify.toml), `vite.config.ts` (`base: './'`) | Static hosting build & asset caching |

---

## Local Development

**Prerequisites:** Node.js `20+` (or `22` LTS) and `npm`.

```bash
# 1. Clone the repository
git clone https://github.com/abhayjha07/crash-court.git

# 2. Navigate into the project directory
cd crash-court

# 3. Install dependencies
npm install

# 4. Start the local Vite development server
npm run dev

# 5. Run strict TypeScript type checking
npm run typecheck

# 6. Run the Vitest automated test suite
npm run test

# 7. Generate the production build in dist/
npm run build

# 8. Preview the production build locally
npm run preview
```

Also available: `npm run test:watch` for continuous Vitest execution while developing.

---

## Free Deployment

Vite compiles with `base: './'` ([vite.config.ts](vite.config.ts)), so relative asset links work cleanly both at domain roots (`/`) and repository subpaths (`/<repo>/`).

### Netlify (Configured)

- **Live Production Deployment:** [https://crashcourt.netlify.app/](https://crashcourt.netlify.app/)

[netlify.toml](netlify.toml) is already included in the repository:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

Connect `abhayjha07/crash-court` in the Netlify dashboard (auto-reads `netlify.toml`), or deploy the built `dist/` bundle directly via `npx netlify-cli deploy --prod --dir=dist`.

### GitHub Pages (Manual Workflow Setup Needed)

> **Current Repository Note:** `.github/workflows/deploy.yml` is **not currently committed** in the repository (omitted locally so standard `git push` works without a `workflow`-scoped PAT).

To enable automated GitHub Pages builds:

1. In your GitHub repository, open **Add file -> Create new file** and name it `.github/workflows/deploy.yml` (installing dependencies via `npm ci`, running `npm run typecheck`, `npm run test`, `npm run build`, and deploying `dist/` with `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`).
2. Under **Settings -> Pages -> Build and deployment**, set **Source** to **GitHub Actions**.
3. Because [vite.config.ts](vite.config.ts) sets `base: './'`, assets resolve properly under `https://<username>.github.io/crash-court/` without hardcoding the repository name.

---

## Testing and Validation

Running `npm run test` and `npm run typecheck` validates both domain correctness and browser-utility resilience:

- **Deterministic PRNG Repeatability (`caseGenerator.test.ts`)** — Confirms identical seeds generate bit-identical streams and diverse causes (`10` each of all 4 causes across seeds `1`–`40`).
- **81-Case Procedural Stress Suite (`caseGenerator.test.ts`)** — Evaluates `60` seeded cases (`20` seeds × `3` difficulties) plus `21` forced `sensor_attack` cases across `easy`/`medium`/`hard`, asserting `2 Hz` monotonicity, zero ambiguous multi-cause triggers (`detectTriggeredFaultSignatures(c)` equals `[c.trueCause]`), benign ceiling compliance, Y-up non-underground projections, ordered post-verdict markers, and `100/100` Rank `S` scoring.
- **Handcrafted Signal Physics (`cases.test.ts`)** — Verifies exact invariants across `CC-01` through `CC-04` (residual bounds, MAVLink anomalies, `145 Hz`/`290 Hz` blade harmonics vs. `16 Hz` aliased control-band spike, asymmetric PWM).
- **Anti-Gaming Rubric (`scoring.test.ts`)** — Verifies deduplication, unknown ID ignoring, partial recall, zero-primary clamping, wrong-cause capping at `50/100`, and pin-everything penalties.
- **Replay Math & Camera Presets (`replayMath.test.ts`, `sceneMapping.test.ts`)** — Validates shortest-arc yaw wraparound (`lerpAngleDeg`), clamping, trajectory scale separation, and valid camera bounds for all `5` subsystems.
- **Client Helpers (`progressStorage.test.ts`, `onboardingStorage.test.ts`, `urlSeed.test.ts`, `webgl.test.ts`)** — Tests malformed JSON recovery, safe Node/restricted-storage fallbacks, and URL query round-trips.
- **Strict TypeScript & Purity** — `npm run typecheck` checks zero TypeScript errors across `src/` with zero DOM/React imports inside `src/domain/`.

---

## Project Structure

```text
crash-court/
├── AGENT_RULES.md                 # Code purity, safety, and verification standards
├── SPEC.md                        # System specification and forensic signature matrix
├── index.html                     # Entry HTML with Space Grotesk / IBM Plex fonts
├── netlify.toml                   # Netlify build & long-lived asset cache config
├── package.json                   # Scripts & dependency manifest
├── tsconfig.json                  # Strict TS compiler rules (noUncheckedIndexedAccess)
├── vite.config.ts                 # Vite/Rolldown manual chunks & base: './' config
├── docs/
│   └── media/                     # Captured live WebGL gameplay screenshots (.png)
└── src/
    ├── App.tsx                    # Top-level screen flow, URL sync, global hotkeys, audio
    ├── index.css                  # Reconnaissance HUD glass, scanlines, typography tokens
    ├── main.tsx                   # React root mount
    ├── data/
    │   └── handcraftedCases.ts    # Curated CC-01 through CC-04 dossiers
    ├── domain/                    # Pure simulation logic (zero React/DOM/WebGL imports)
    │   ├── types.ts               # Core telemetry, message, clue, and verdict schemas
    │   ├── subsystems.ts          # 5 hardware components, 5 evidence panels, 4 causes
    │   ├── telemetryBuilder.ts    # 2 Hz frame sampling and Gaussian FFT spectrum builder
    │   ├── forensicThresholds.ts  # Non-ambiguity thresholds & fault detection audit
    │   ├── prng.ts                # Deterministic Mulberry32 PRNG
    │   ├── caseGenerator.ts       # Seeded Easy / Medium / Hard case & decoy generator
    │   ├── replayMath.ts          # Trajectory projection, interpolation, post-verdict pins
    │   ├── scenePresets.ts        # 3D camera overview & subsystem focus coordinates
    │   ├── scoring.ts             # 100-pt investigation rubric & rank grading
    │   └── __tests__/             # Domain unit and stress test suites
    ├── lib/                       # Persistence, Web Audio synth, playback clock, WebGL probe
    │   └── __tests__/             # Storage, URL seed, and WebGL availability tests
    └── components/
        ├── CaseDesk.tsx           # Scenario selector & seeded procedural case form
        ├── CaseBrief.tsx          # Pre-deployment mission and operator statement view
        ├── Workspace.tsx          # Full-bleed investigation view, scrubber, evidence bag
        ├── VerdictModal.tsx       # Native <dialog> root-cause filing modal
        ├── ResultScreen.tsx       # Post-verdict score audit, clue review, 3D replay
        ├── ReconHudOverlay.tsx    # Live compass azimuth tape, REC timer, FX & audio controls
        ├── SignalScopeCanvas.tsx  # Real-time 180×42 signal waveform canvas
        ├── FieldManualModal.tsx   # Press [H] pocket forensic guide & 4-cause cheat sheet
        ├── GuidedCoachNote.tsx    # Non-spoiling CC-01 4-step walkthrough overlay
        ├── EvidencePinboard.tsx   # Evidence bag management and clue clear controls
        ├── ClueStrip.tsx          # Inline telemetry anomaly pinning cards
        ├── CopyCaseLinkButton.tsx # Shareable ?seed=&diff= clipboard helper
        ├── AppHeader.tsx          # Result report header bar
        ├── panels/                # Five synchronized telemetry inspection drawers
        └── scene/                 # Lazy-loaded Three.js diorama, effects & 2D fallbacks
```

---

## Limitations and Future Work

### Current Limitations
- **Synthetic Mathematical Models Only** — Telemetry curves and FFT spectra are authored/procedural approximations (`telemetryBuilder.ts`, `caseGenerator.ts`), not aerodynamic solver output or real flight-controller binary `.bin`/`.ulg` logs.
- **Educational Scope** — Real UAV accident investigations require full DFDR log parsing, physical airframe teardown, RF spectrum captures, and environmental forensics beyond this 5-panel model.
- **Browser-Local Persistence** — Case completion records and onboarding preferences live solely in `localStorage` without cloud export/import.
- **Large Optional 3D Chunk** — While deferred from initial HTML paint via `React.lazy`, opening the 3D scene downloads the Three.js/R3F vendor chunk (`~959 kB` minified).
- **Pending Repo Automation & GIF Media** — Automated GitHub Actions deployment (`.github/workflows/deploy.yml`) and an animated `docs/media/replay-demo.gif` capture are currently not committed in the repository.

### Potential Next Additions
- Exportable/importable JSON investigation case reports for classroom grading.
- Optional binary log parser adapter mapping sample ArduPilot/PX4 synthetic logs into `CaseData`.
- Recording `docs/media/replay-demo.gif` with `ffmpeg` and adding `.github/workflows/deploy.yml` through the GitHub web interface.

---

## Closing

Crash Court demonstrates how strict separation between a deterministic pure-TypeScript simulation core and a lazy-loaded interactive WebGL interface produces a testable, reproducible, zero-backend educational forensics workbench.

- **Live Demo:** [crashcourt.netlify.app](https://crashcourt.netlify.app/)
- **Repository:** [github.com/abhayjha07/crash-court](https://github.com/abhayjha07/crash-court)
- **Technical Specification:** [SPEC.md](SPEC.md)
- **Engineering Standards:** [AGENT_RULES.md](AGENT_RULES.md)
