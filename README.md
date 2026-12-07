# Crash Court

**A browser-based 3D drone crash investigation workbench for diagnosing synthetic avionics, navigation, link, and mechanical failures.**

> **SYNTHETIC TELEMETRY · EDUCATIONAL SIMULATION**
> All flight trajectories, GPS/IMU coordinates, MEMS vibration spectra, MAVLink logs, and incident dossiers in Crash Court are **100% synthetic** and created strictly for **defensive forensic education**. This repository contains zero real exploit tools, offensive attack payloads, hardware-targeting instructions, backends, or network telemetry integrations.

---

## What It Is

Crash Court puts you in the seat of an avionics crash investigator. Each incident presents a wrecked quadcopter in an interactive 3D crash diorama paired with five synchronized sensor panels. Your job is to inspect the hardware, scrub through the flight timeline, pin verified primary anomalies while filtering out benign red herrings, and file an official root-cause verdict.

---

## How to Play

1. **Open a Dossier or Generate a Seeded Case:** Choose one of the four handcrafted dossiers (`CC-01`–`CC-04`) or spin up an infinite reproducible scenario (`?seed=4821&diff=hard`) in `Easy`, `Medium`, or `Hard` mode.
2. **Inspect the 3D Wreckage (`Crash Site`):** Orbit the crash diorama, enable **X-Ray (`X`)** to inspect internal flight-controller and battery hardware, and click any subsystem (`Propellers`, `GPS Module`, `Flight Controller / IMU`, `Telemetry Radio`, `Battery`) to focus the camera and open its matching sensor view.
3. **Reconstruct the Flight (`Reconstruct Flight`):** Scrub or play back the full flight at `0.5x / 1x / 2x` speed to compare the **True IMU** trajectory against the **GPS Reported** track in 3D, synchronized at 60 fps with every 2D chart playhead.
4. **Pin Verified Evidence:** Cross-check flight paths, GPS–IMU residuals, gyro-vs-accel attitude agreement, MAVLink packet authentication, FFT frequency bands, and timeline events. Pin primary clues to the Evidence Pinboard—and skip noisy decoys.
5. **File Your Verdict:** Submit your root-cause finding to receive a 100-point forensic audit (`Root Cause 50` + `Evidence Recall 35` + `Noise Discipline 15`), unlock post-verdict 3D onset/peak/impact markers, and review practical defensive mitigations.

### Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `1` – `5` | Switch between the 5 evidence panels |
| `Space` | Play / Pause flight timeline playback |
| `X` | Toggle X-Ray chassis cutaway in 3D Crash Site view |
| `R` | Reset 3D camera to overview framing |

---

## The 4 Synthetic Crash Signatures

| Cause | Primary Telemetry Signature | Defender Mitigations |
| :--- | :--- | :--- |
| **GPS Spoofing** (`CC-01: Ghost Drift`) | Sustained GPS-vs-IMU position divergence (`>= 10 m`) and Baro-vs-GPS altitude split (`>= 4.5 m`) while motors, FFT, and MAVLink signatures stay nominal. | Enable EKF GPS-vs-IMU innovation gating, cross-check GNSS height against barometric hold, and flag GNSS AGC anomalies. |
| **Command Injection** (`CC-02: Rogue Override`) | Two or more unsigned, invalid-signature, or duplicate-sequence control frames (e.g., rogue `SET_MODE` / `SET_ATTITUDE_TARGET`) while GPS–IMU and pre-impact vibration stay normal. | Enforce MAVLink2 cryptographic packet signing, whitelist authorized `SYSID_MYGCS` stations, and encrypt telemetry links. |
| **Mechanical Fault** (`CC-03: Blade Shear`) | Sharp `1x RPM` spectral peak (`>= 0.85 g` in `115–180 Hz`) plus `2x` harmonic and affected motor PWM saturation (`>= 97%`), with clean GPS–IMU and valid MAVLink signatures. | Conduct pre-flight blade balance/nick checks, alert on single-motor saturation, and maintain obstacle standoff clearance. |
| **Sensor Attack — MEMS Gyro Aliasing** (`CC-04: Phantom Roll`) | High-frequency interference aliases down into the low-frequency gyro control band (`8–28 Hz >= 0.75 g`), causing gyro-vs-accel attitude disagreement (`>= 18°`) and opposing-pair counter-steering while the `115–180 Hz` RPM band stays clean. | Use dual dissimilar IMUs with voting failover, add acoustic/vibration isolation foam on the FC stack, gate gyro-vs-accel divergence, and apply anti-aliasing + sampling jitter. |

*What is aliasing?* When sensor interference oscillates faster than a MEMS gyroscope's sampling Nyquist rate, the discrete sampler folds that high-frequency energy down into the autopilot's low-frequency control band (`8–28 Hz`), tricking the attitude estimator into tilting a healthy aircraft.

---

## Engineering Highlights

- **Pure Static Architecture:** Zero backend, zero database, zero runtime network calls. Built with Vite 8, React 19, TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, zero `any`), Tailwind CSS v4, and Recharts.
- **Strictly Decoupled Domain Layer (`src/domain/`):** Zero React, DOM, or Three.js imports inside `src/domain/`. Telemetry builders, scoring anti-cheat rules, trajectory projection math, seeded Mulberry32 PRNG, and non-ambiguity forensic threshold classifiers are 100% unit-tested in Node.
- **Procedural Low-Poly 3D & Lazy Chunking:** Custom Three.js (`@react-three/fiber` v9 + `@react-three/drei` v10) drone and site dioramas built from lightweight primitives with `dpr={[1, 1.5]}`. Code-split via `React.lazy()` and Rolldown priority `codeSplitting` groups (`vendor-react`, `vendor-charts`, `vendor-3d`) with zero `vendor-3d` preload on initial load and an interactive 2D SVG fallback when WebGL is unavailable or `2D Only` is enabled.
- **Mathematically Verified Procedural Generation:** Every `(seed, difficulty)` pair is deterministic and verified across stress suites so `detectTriggeredFaultSignatures(caseData)` resolves cleanly to `[caseData.trueCause]` with zero overlap—even with `Hard`-mode benign red herrings.

---

## Screenshots & 3D Replay GIF

<!-- Drop captured media into docs/media/ and commit to showcase the live UI -->
![Crash Court 3D Crash Site & Forensic Workbench](docs/media/crash-scene.png)

![Crash Court 3D Flight Reconstruction Replay](docs/media/replay-demo.gif)

### Quick macOS Capture Instructions

```bash
# 1. Start the app locally and open a case in Chrome/Safari
npm run dev

# 2. Press Cmd+Shift+5 to capture a screenshot -> save as docs/media/crash-scene.png
#    Or record a 6-10s Replay clip (.mov) and convert to a crisp GIF with ffmpeg:
mkdir -p docs/media
ffmpeg -i ~/Desktop/replay-recording.mov -vf "fps=15,scale=1200:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse" docs/media/replay-demo.gif
```

---

## Local Development

```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Strict TypeScript check (tsc --noEmit)
npm run test       # Run Vitest unit & 80-case stress suites
npm run build      # Type-check and build production bundle to dist/
npm run preview    # Preview built static bundle locally
```

---

## Free Static Deployment

Built with `base: './'` in [vite.config.ts](vite.config.ts) so static assets resolve cleanly from both root domains and repository subpaths.

### GitHub Pages
1. Push to `main` or `master`.
2. In **Repository Settings → Pages**, set **Source** to **GitHub Actions**.
3. The included workflow ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) automatically runs `npm ci`, `typecheck`, `test`, `build`, and deploys `dist/`.

### Netlify
1. Connect the repository in Netlify (or drag-and-drop `dist/` after `npm run build`).
2. [netlify.toml](netlify.toml) pre-configures `command = "npm run build"` and `publish = "dist"`.
