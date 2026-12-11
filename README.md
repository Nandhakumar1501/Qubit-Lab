# Qubit Lab

**Qubit Lab** is an interactive Bloch sphere and single-qubit quantum circuit studio built as a zero-backend static web application (React + TypeScript + Vite + lazy-loaded Three.js + SVG).

It is inspired by **Project 25: Interactive Bloch Sphere & Single-Qubit Gate Visualizer** and designed so a student can explore single-qubit geometry immediately, a teacher can demonstrate relative phase in class, and a recruiter can test everything with zero sign-in.

## Signature Feature: “Same probabilities, different states”

In **Compare** mode (accessible directly from the Lab screen), visitors compare:
- **Circuit A:** `[H, H]` starting from `|0⟩`
- **Circuit B:** `[H, Z, H]` starting from `|0⟩`

At the intermediate **Inspect** checkpoint (`A` step 1 vs `B` step 2), both qubits yield identical **50% / 50%** Z-basis probabilities—yet their Bloch arrows point in opposite directions (`+x` vs `−x`, fidelity `0.000`). Applying the final `H` gate reveals how relative phase controls interference, sending `A` to `|0⟩` (100% `0`) and `B` to `|1⟩` (100% `1`).

---

## Windows Local Setup & Commands

Prerequisites: **Node.js 20+** (verified on `v22.19.0`) and **npm**. Python 3.10+ is optional for dev-time math verification.

```powershell
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. TypeScript check
npm run typecheck

# 4. Run unit and component tests (Vitest)
npm test

# 5. Build production static bundle (outputs to dist/)
npm run build

# 6. Preview production build locally (http://localhost:4173)
npm run preview

# 7. Run browser acceptance tests against the production build
npm run test:e2e

# 8. Optional Python physics parity check (uses stdlib; cross-checks Qiskit if installed)
python scripts/verify_physics.py
```

---

## Architecture

Responsibilities are separated into five layers:

1. **Quantum Engine (`src/quantum/complex.ts`, `src/quantum/engine.ts`, `src/quantum/challenges.ts`):**
   - Pure TypeScript math with zero React, DOM, or Three.js imports.
   - Double-precision complex amplitudes `[α, β]`, Bloch coordinates, Z-basis probabilities, fidelity $F = |\langle\psi_A|\psi_B\rangle|^2$, Rodrigues surface rotation axes, and injectable Z-basis shot sampling.
2. **Experiment State (`src/state/circuitStore.ts`, `src/state/compareStore.ts`):**
   - Single authoritative circuit model (`prep`, `gates`, `selectedStep`, undo/redo history, 256-gate limit).
   - Independent A/B comparison state with guided checkpoint tracking.
3. **Visualization (`src/components/BlochSpherePanel.tsx`, `BlochSphere3D.tsx`, `BlochSphere2D.tsx`, `ProbabilityBars.tsx`, `StateInspector.tsx`, `CircuitTimeline.tsx`, `MeasurementLab.tsx`):**
   - Renders initial controls and dual-plane (`x–z`, `x–y`) 2D SVG immediately; lazy-loads Three.js (`three-vendor` chunk) on demand.
   - Falls back cleanly to 2D projections if WebGL is unavailable or loses context.
   - On-demand Three.js rendering loop stops when idle to conserve battery and CPU.
4. **Persistence & Sharing (`src/persistence/experimentCodec.ts`, `src/persistence/storage.ts`):**
   - Versioned `v1` JSON schema for single circuits and comparisons (stores only preparation, gate operations, and selected step—never derived physics or undo history).
   - URL-fragment sharing (`#q=1.<base64url>`) bounded to 4,000 characters, opening as an unsaved experiment that preserves the recipient's local draft.
   - Theme/accessibility preferences stored separately from experiment data.
5. **Presentation & Accessibility (`src/styles/tokens.css`, `src/styles/global.css`, `src/hooks/useAppearance.ts`, `src/components/AppearanceModal.tsx`):**
   - Five appearance options: **System**, **Light**, **Dark**, **High Contrast**, and **Inverted Colors** (reverse-luminance palette without CSS `invert()`).
   - Pre-paint theme/reduced-motion application, `44×44` CSS-pixel touch targets, polite live announcements, keyboard-only timeline editing (`← Move Left`, `Move Right →`, `Delete`), and `320px+` mobile reflow.

---

## Quantum Math & Renderer Conventions

- **Basis ordering:** Computational Z-basis $|0\rangle = [1, 0]^T$, $|1\rangle = [0, 1]^T$.
- **Bloch coordinates:**
  $$x = 2\operatorname{Re}(\alpha^*\beta), \quad y = 2\operatorname{Im}(\alpha^*\beta), \quad z = |\alpha|^2 - |\beta|^2$$
- **Custom state preparation:** $|\psi\rangle = \cos(\theta/2)|0\rangle + e^{i\varphi}\sin(\theta/2)|1\rangle$ with polar $\theta \in [0^\circ, 180^\circ]$ and azimuthal $\varphi \in [0^\circ, 360^\circ]$.
- **Gate order:** Gates apply left-to-right; timeline `[H, Z]` evaluates $Z \cdot H \cdot |\psi_0\rangle$.
- **Quantum → Three.js world mapping (`src/components/blochMapping.ts`):**
  - `threeX = quantumY` (`|+i⟩` right)
  - `threeY = quantumZ` (`|0⟩` north pole up, `|1⟩` south pole down)
  - `threeZ = quantumX` (`|+⟩` forward toward viewer)

---

## Static Hosting Instructions

Running `npm run build` produces a self-contained static site in `dist/` with no backend or environment variables required:

- **Cloudflare Pages / Netlify / Vercel:** Connect repository, set build command to `npm run build`, and publish directory to `dist`.
- **GitHub Pages:** Set `base` in `vite.config.ts` if deploying under a repo subpath (e.g. `base: '/qubit-lab/'`), build `dist/`, and deploy via GitHub Actions `actions/upload-pages-artifact`.

---

## 60-Second Demo Walkthrough

1. **Immediate Lab:** Open Qubit Lab (`|0⟩`, north pole, `0: 100%`, `1: 0%`). Press **H**—arrow sweeps along a great-circle arc to `+x` (`50% / 50%`). Press **H** again—arrow returns north (`100% / 0%`).
2. **Time Travel & Insertion:** Click **Step 1: H**, press **Z**, then press **H** to see `H → Z → H` end at `|1⟩` (south pole). Click **Step 1** again and insert **X**—later gates stay intact; hit **Undo** to restore `H → Z → H`.
3. **Simulated Shots:** Open **Measurement Lab** and click **Run Simulated Measurements** (1,000 shots) at the final step (`|1⟩`) to observe deterministic `0: 0, 1: 1000`.
4. **Signature Comparison:** Click **Try the comparison demo**. Inspect Checkpoint 2 (`A=[H]` at `+x` vs `B=[H,Z]` at `−x`, both 50/50, fidelity `0.0000`), then Checkpoint 3 (`|0⟩` vs `|1⟩`).
5. **Zero-Backend Sharing:** Click **Share**, copy the `#q=1....` link, and open it in an incognito/fresh window to reconstruct the exact comparison and selected checkpoint.
