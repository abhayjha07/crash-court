# CRASH COURT — UAV Black-Box Forensic Investigation Game

> **SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION**
> All flight logs, MAVLink packet sequences, vibration spectra, and drone crash scenarios in Crash Court are **100% synthetic educational simulations** generated deterministically in-browser. Failure descriptions focus strictly on defensive anomaly detection and physical stabilization concepts—containing zero exploit payloads, radio/RF attack procedures, or offensive instructions.

**Crash Court** is an interactive 3D UAV crash-site forensics game styled as a **Live Black-Box Recon Terminal**. Step into an active digital crash perimeter—inspect damaged drone hardware on a wireframe LiDAR terrain, scrub synchronized multi-panel flight telemetry, separate primary anomalies from harmless red herrings, and file an official root-cause verdict to unlock full dual-path 3D flight reconstruction.

---

## Screenshots

### 1. Live Black-Box Recon Terminal (`CaseDesk`)
![Crash Court Live Black-Box Recon Home Terminal](docs/media/home-recon.png)
*Live procedural 3D crash diorama in `'attract'` mode with flickering ember light, smoke wisps, GLSL LiDAR ring sweep, optical azimuth HUD, and live black-box oscilloscope.*

### 2. Investigation Workspace & Telemetry Drawer (`CC-01: Ghost Drift`)
![Crash Court Investigation Workspace with GPS/IMU Drawer](docs/media/workspace-drawer.png)
*Clicking a 3D drone module or hardware selector smoothly focuses the camera and opens the synchronized forensic drawer—complete with a Recon Query, Normal-vs-Suspicious baseline guide, real-time `t = 18.0s` chart readout, and `GUIDE 2/4` walkthrough.*

### 3. Post-Verdict Score & Unlocked 3D Flight Reconstruction (`ResultScreen`)
![Crash Court Post-Verdict 3D Dual-Path Flight Reconstruction](docs/media/post-verdict-replay.png)
*Submitting a verdict unlocks the 100-point rubric breakdown and reveals the post-verdict 3D trajectory replay comparing **True IMU** vs. **Reported GPS** paths with fault-onset, anomaly-peak, and impact markers.*

---

## Key Features & Controls

- **Live Black-Box Recon HUD (`ReconHudOverlay.tsx`, `SignalScopeCanvas.tsx`)**: Real-time 60 fps azimuth heading tape synced to the orbital camera, `REC` elapsed clock, `AUDIO` mute toggle, `FX` toggle for smoke/sparks, and a live `180×42` black-box signal oscilloscope.
- **Procedural 3D Crash Diorama & Deferred Bundle (`src/components/scene/`)**: Built with `@react-three/fiber` and `@react-three/drei` using purely procedural low-poly geometry (zero external `.glb`/texture downloads). `CrashSceneCanvas` is strictly `React.lazy()` loaded so `dist/index.html` ships with zero `vendor-3d` `<link rel="modulepreload">` tags and paints immediately over an animated 2D topographic radar (`AnimatedTopoRadar2D.tsx`) if WebGL is unavailable or still streaming.
- **First-Timer Onboarding & Pocket Field Manual (`FieldManualModal.tsx`, `GuidedCoachNote.tsx`)**: Built-in Pocket Field Manual (`[H]`), step-by-step non-spoiling `CC-01` guided walkthrough (`GUIDE 1/4`–`4/4`), and Normal-vs-Suspicious telemetry baselines inside every panel (`PanelQuestionBanner.tsx`).
- **Procedural Web Audio Synth (`src/lib/soundFx.ts`)**: Zero-dependency Web Audio feedback for telemetry scrubbing, clue pinning, UI transitions, and verdict submission.
- **4 Handcrafted Case Files + Seeded Procedural Generator (`src/domain/caseGenerator.ts`)**:
  - `CC-01: Ghost Drift` (Easy — `gps_spoofing`)
  - `CC-02: Rogue Override` (Medium — `command_injection`)
  - `CC-03: Blade Shear` (Easy — `mechanical_fault`)
  - `CC-04: Phantom Roll` (Hard — `sensor_attack`)
  - **Procedural Seed Mode**: Deterministic `mulberry32` PRNG (`src/domain/prng.ts`) supporting `Easy`, `Medium`, and `Hard` difficulty tiers and shareable URLs (`?seed=4821&diff=hard`).
- **Strictly Spoiler-Gated Scoring (`src/domain/scoring.ts`)**: Post-verdict 3D onset/peak/impact callout pins remain strictly locked until a verdict is submitted. Scoring weights Root Cause (`50`), Primary Evidence Recall (`35`), and Noise Discipline (`15`).

### Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `1` – `5` | Open / switch evidence drawers (`Flight Path`, `GPS / IMU Check`, `MAVLink Log`, `Vibration / FFT`, `Motor & Power`) |
| `Space` | Play / Pause flight reconstruction scrubber |
| `X` | Toggle 3D drone X-Ray frame cutaway |
| `R` | Reset 3D camera view |
| `H` | Open / close Pocket Field Manual |
| `Esc` | Close active drawer, evidence bag, or modal |

---

## Forensic Cause Reference (Synthetic Signatures)

| Cause ID | Flight Path & GPS–IMU Signature | MAVLink Auth & Sequence | Vibration FFT & Motors |
| :--- | :--- | :--- | :--- |
| `gps_spoofing` | Smooth `gpsPos` / `gpsAltM` drift away from `truePos` / `baroAltM`; `gpsImuResidualM > 10 m` | Cleanly signed, monotonic `seq` | Nominal spectrum (`< 0.25 g`), balanced PWM |
| `command_injection` | Tight GPS–IMU lock (`< 1 m`) until sudden uncommanded attitude/mode jump | Duplicate `seq`, unsigned or invalid-signature commands from rogue `sysid` | Nominal until physical ground impact |
| `mechanical_fault` | Tight GPS–IMU lock (`< 2 m`); rapid roll toward failed arm | Cleanly signed, monotonic `seq` | Sharp 1x/2x RPM harmonic spikes (`115–180 Hz`); damaged motor saturates (`>= 97%` PWM) |
| `sensor_attack` *(MEMS Gyro Aliasing)* | Tight GPS–IMU lock (`<= 2.2 m`), large `gyroAccelDeltaDeg >= 18°` divergence | Cleanly signed, monotonic `seq` | High-frequency mechanical/acoustic interference aliasing down into the `8–28 Hz` flight-control band (`>= 0.75 g`), clean RPM harmonic band, asymmetric opposing motor pair saturation |

---

## Architecture Overview

- **`src/domain/`** — Pure, framework-agnostic TypeScript simulation engine (zero React/DOM/WebGL imports, zero `Math.random()`):
  - `types.ts`, `subsystems.ts`, `telemetryBuilder.ts`, `forensicThresholds.ts`
  - `prng.ts` (`mulberry32`), `caseGenerator.ts`, `replayMath.ts`, `scenePresets.ts`, `scoring.ts`
- **`src/data/handcraftedCases.ts`** — Curated dossiers `CC-01` through `CC-04`.
- **`src/components/`** — Recon UI (`CaseDesk`, `CaseBrief`, `Workspace`, `VerdictModal`, `ResultScreen`, `ReconHudOverlay`, `SignalScopeCanvas`, `FieldManualModal`, `GuidedCoachNote`, `EvidencePinboard`, `ClueStrip`, telemetry drawers in `panels/`, and WebGL/3D scene modules in `scene/`).
- **`src/lib/`** — Playback clock (`useFlightPlayback.ts`), Web Audio synthesizer (`soundFx.ts`), progress & onboarding persistence (`progressStorage.ts`, `onboardingStorage.ts`), shareable URL parser (`urlSeed.ts`), and WebGL capability probe (`webgl.ts`).

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Run strict TypeScript check (tsconfig + node/vitest configs)
npm run typecheck

# Run pure domain & storage unit tests (Vitest)
npm run test

# Production build (dist/ uses base: './' and lazy-loaded 3D vendor chunk)
npm run build

# Preview production build locally
npm run preview
```

### Optional Local GIF Recording (`ffmpeg`)

Static screenshots in `docs/media/` were captured directly from live WebGL frames. To record an animated 3D replay GIF locally (requires `ffmpeg`):

```bash
mkdir -p docs/media
ffmpeg -i ~/Desktop/replay-recording.mov \
  -vf "fps=14,scale=900:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse" \
  docs/media/replay-demo.gif
```

---

## Static Deployment (Zero-Cost Hosting)

Vite builds with `base: './'`, ensuring assets resolve cleanly both on custom domains/root paths and repository subpaths (`/<repo>/`).

- **GitHub Pages**: Push to `main`/`master` with Pages source set to **GitHub Actions** — [.github/workflows/deploy.yml](.github/workflows/deploy.yml) runs `npm ci`, `npm run typecheck`, `npm run test`, `npm run build`, and deploys `dist/`.
- **Netlify**: [netlify.toml](netlify.toml) sets `command = "npm run build"` and `publish = "dist"`. Connect the repository or run `npx netlify-cli deploy --prod --dir=dist`.
