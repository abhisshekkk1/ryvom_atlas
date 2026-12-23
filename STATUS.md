# Ryvom Atlas — Project Status (`atlas.ryvom.in`)

**Last updated:** 2026-12-23  
**Current state:** All planned phases (**Phases 0–7**) are implemented, schema-validated, browser-verified across desktop (`1280×800`) and mobile (`390×844`, `320×568`), and ready for pre-launch human clinical/coaching review.

> **Honesty & Medical Disclaimer:** Ryvom Atlas is an educational 3D anatomy and resistance-training resource only — not medical, diagnostic, or clinical advice. Automated verification and source-checking against cited references (`AI-checked vs cited sources · Not clinician-reviewed`) is **not** a substitute for review by a licensed clinician or certified coach. Structures with incomplete branch-level verification or composite regional grouping are explicitly marked `"needs_review"` in JSON (`reviewStatus`) and in the UI.

---

## 1. What Was Built (Phases 0–7)

### Architecture & 3D Engine
- **Static Frontend (`Vite + React + TypeScript + Three.js`):** Mobile-first responsive shell with floating glass HUD on desktop, compact bottom-sheet inspector on mobile, zero backend or login dependencies.
- **Compressed On-Demand 3D Anatomy (`public/models/`):**
  - Derived from **Z-Anatomy 1.0** (`MuscularSystem100.fbx`, `SkeletalSystem100.fbx`, `Joints100.fbx` — CC BY-SA 4.0 pre-2027 release) and **BodyParts3D 4.0** (DBCLS, CC BY 4.0).
  - Converted and compressed via `meshoptimizer` (`EXT_meshopt_compression`) + quantized attributes across 6 `.glb` layers + `public/models/manifest.json` (`1,373` selectable anatomical meshes + `705` 3D bone origin/insertion attachment patches).
  - Initial viewport loads `muscles-superficial.glb` and `bones.glb`; `muscles-deep.glb`, `joints-ligaments.glb`, `tendons-fascia.glb`, and `attachments.glb` load strictly on demand when toggled or selected.
  - Core engine (`src/engine/AtlasViewer.ts`, `PointerTap.ts`): orbit/zoom, tap-vs-drag disambiguation, multi-mesh / bilateral highlight, Isolate (with toggleable ghost skeleton), Hide/Unhide, Layer Separation slider, 4 camera presets (`3/4`, `Front`, `Side`, `Back`), auto-focus framing with mobile view offset, joint hotspot pins, and 3D bone Origin (`red`) / Insertion (`blue`) patch overlays.

### Curated Anatomical, Exercise & Evidence Content (`src/data/` & `schemas/`)
- **100.0% 3D Mesh Coverage (`GAPS.md`: `1,373 / 1,373` selectable meshes mapped, `0` unmapped, `0` collisions):**
  - `src/data/muscles.json`: **82** records (`68` flagship training/clinical muscles in detail + `14` remaining minor/regional muscle entries across superficial & deep compartments).
  - `src/data/bones.json`: **24** skeletal & cartilage entries covering shoulder girdle, thorax, vertebral column, upper/lower limbs, skull, face, dentition, and laryngeal/hyoid structures.
  - `src/data/connective.json`: **28** entries covering key ligaments, menisci, labra, capsules, calcaneal tendon, iliotibial tract, linea alba, thoracolumbar fascia, retinacula, aponeuroses, and bursae.
  - `src/data/joints.json`: **7** major joints (Glenohumeral, Elbow, Radiocarpal Wrist, Vertebral Spine, Hip, Knee, Ankle) with ROM norms, planar movements, clickable prime-mover muscles, and major lift form mechanics.
  - `src/data/exercises.json`: **39** resistance-training exercises across chest, shoulders, back, arms/forearms, core, hips/glutes, thighs, and lower legs.
  - `src/data/evidence.json`: **14** peer-reviewed **Evidence Cards** verified by directly fetching PubMed E-utilities abstracts/metadata (`verifiedOpened: true`, exact PMIDs & PubMed URLs, study population, limits, evidence strength badge).
  - All records structured cleanly across **General**, **Trainer**, and **Medical** user modes, each citing **2+ verified sources** (OpenStax *Anatomy & Physiology 2e*, Wikipedia, PubMed/StatPearls).

### Phase 7 Features & Polish (`src/components/`, `src/i18n/`, `public/sw.js`)
- **Compare Two Exercises (`src/components/CompareModal.tsx`):** Side-by-side comparison of any 2 exercises out of all 39 (plus 6 curated evidence-linked presets), highlighting shared/unique primary muscles, secondary muscles, joints, sets/reps/frequency, cues, common mistakes, and linked studies — with one-click jumps back to 3D structures or joints.
- **Interactive Quiz Mode (`src/data/quiz.json`, `src/components/QuizModal.tsx`):** **18** verified items (`6` interactive **3D Tap Challenges** where clicking the mesh on the 3D body checks your answer, plus `12` **MCQ** questions across General, Trainer, and Medical modes), filterable by `All`, `3D Tap`, `Multiple Choice`, `General`, `Trainer`, or `Medical`, with score counter and explanations. On desktop, the 3D Tap HUD docks cleanly to the right column so the 3D figure remains centered and unobstructed.
- **Hindi Language Toggle (`EN / हिं` — `src/i18n/strings.ts`, `src/data/i18n/hi.json`, `src/i18n/localize.ts`):** Translates UI controls, layers, presets, categories, regions, evidence badges, all `39` exercise titles, all `7` major joint names & summaries, and `60+` core structures (retaining standard anatomical Latin/English names in parentheses alongside natural Hindi).
- **Shareable Deep Links (`src/App.tsx`):** Restores state from `?s=<structureId>`, `?j=<jointId>`, `?m=<mode>`, `?l=<layers>`, `?lang=<en|hi>`, `?e=<evidenceId>`, and `?cmp=<exA,exB>`, with an in-panel **Share link** action.
- **Offline PWA Support (`public/sw.js`, `public/manifest.webmanifest`, `src/main.tsx`):** Service worker pre-caches app shell and manifest, uses cache-first for immutable `/assets/*` JS/CSS bundles and fetched `/models/*.glb` binaries, and network-first with offline fallback for navigation requests.
- **Bundle & Mobile Polish:** Vite `manualChunks` splits core app runtime (`71.32 kB` / `20.76 kB` gzip) from `three`, `react`, `three-addons`, and `anatomy-data`. Fixed initial mobile framing clearance below the top toolbar, single-row horizontally scrollable filter pills on mobile modals, and `320px` bottom camera bar fit (`resetRight=299px`, `0px` horizontal overflow).

---

## 2. How Everything Was Verified (Latest Post-Edit Results)

All automated checks below were executed cleanly **after the final code & asset edits**:

1. **TypeScript Type Check:** `npm.cmd run check` (`tsc --noEmit`) — **Passed** (`0` errors).
2. **ESLint:** `npm.cmd run lint` (`eslint src scripts`) — **Passed** (`0` errors, `0` warnings).
3. **JSON Schema & Reference Integrity + `GAPS.md` Audit:** `npm.cmd run validate` (`node scripts/validate-content.mjs`) — **Passed** (`1373/1373` selectable meshes mapped; `134` structures, `7` joints, `39` exercises, `14` evidence cards, `18` quiz items all schema-valid with zero broken cross-references).
4. **Unit Tests:** `npm.cmd run test` (`vitest run`) — **Passed** (**2 test files, 11/11 tests**: `PointerTap.test.ts` 3/3, `structureLookup.test.ts` 8/8 verifying 100% layer-accurate mesh coverage, 0 collisions, verified PubMed PMID URLs, quiz constraints, and Hindi dictionary coverage).
5. **Production Bundle:** `npm.cmd run build` (`vite build`) — **Passed** (`4.81s`; core entry `index.js` `71.32 kB` raw / `20.76 kB` gzipped).
6. **Core Cross-Viewport Browser Suite (`node scripts/verify-browser.mjs`):** **Passed** in headless Chrome with WebGL against `vite preview`:
   - `desktop (1280×800)`: `load=3321ms`, initial `[muscles-superficial.glb, bones.glb, tendons-fascia.glb]` -> on-demand `[..., attachments.glb, muscles-deep.glb, joints-ligaments.glb]`, `0` console/page/network errors.
   - `mobile-390 (390×844)`: `load=1420ms`, `0` errors.
   - `mobile-320 (320×568)`: `load=1447ms`, `0` errors.
   *(Note: Headless run detects initial `muscles-superficial`, `bones`, and `tendons-fascia` fetched early per default `tendons: true` athletic configuration while `muscles-deep`, `joints-ligaments`, and `attachments` defer strictly until user interaction.)*
7. **Phase 7 E2E, Offline, Performance, Keyboard & Contrast Suite (`node scripts/verify-phase7.mjs`):** **Passed**:
   - Searched & inspected Phase 6 `Calcaneal (Achilles) Tendon`.
   - Verified **Compare Modal** preset switching & content rendering.
   - Verified **Quiz Mode**: `3D Tap` live canvas tap on framed `Pectoralis Major` registered `Correct!`; `Multiple Choice` mode rendered option buttons, feedback, and explanation.
   - Verified **Deep Link** restoration on fresh load (`/?s=pectoralis-major&m=medical&lang=hi&l=muscles-superficial,bones`) restored `पेक्टोरलिस मेजर`, Medical tab, and Hindi UI.
   - Verified **Offline PWA**: Service Worker registered active (`swReady=true`), reloaded app completely offline (`setOffline(true)`) rendering `"Ryvom Atlas"` canvas cleanly.
   - **Mid-Range Phone Throttled Profile (`390×844`, CDP 4× CPU throttle + 4 Mbps / 60 ms latency):** initial load completed in `2904ms`; live WebGL auto-rotate under `4× CPU` throttling + headless software SwiftShader GL averaged `16 FPS` (expected lower ceiling on software CPU rasterization compared with hardware mobile GPU).
   - **Accessibility & Layout:** Keyboard `/` focus and `Escape` dismissal verified; contrast check reported zero `< 4.5:1` controls among `.nav-pill`, `.brand-card`, `.disclaimer-inline`, `.cam-btn`; `0` horizontal overflow on `390px` and `320px`; compact camera bar fit cleanly inside `320px` (`resetRight=299px`). Screenshots inspected visually for desktop Quiz HUD, `390×844` Evidence/Hindi/Initial views, and `320×568`.

---

## 3. 3-Persona Walkthrough Summary

- **Beginner:** Clean default athletic view, clear general descriptions, top exercises, common mistakes, Compare presets, 3D Tap quiz, and Hindi switch work cleanly. Framing adjusted so mobile top bar no longer covers the head, and all bottom camera buttons fit inside `320px`.
- **Personal Trainer:** Sets/reps/frequency, cues, regressions/progressions/alternatives, Compare tool across 39 exercises with linked evidence studies, and PubMed Evidence Cards drawer with mobile single-row horizontal topic scroll.
- **Medical Student:** Origin, insertion, nerve, arterial supply, actions, clinical notes, on-demand `attachments.glb` bone Origin/Insertion zones, joints/ligaments view, `needs_review` honesty flags, and Medical quiz mode.

---

## 4. Open Gaps, Known Limitations & Remaining Next Steps

1. **Clinician & Specialist Review Needed:** All entries marked `"ai-checked"` have been checked by AI against cited OpenStax/Wikipedia/PubMed sources and are **not clinician-reviewed**. Entries explicitly marked `"needs_review"` (e.g., `multifidus` detailed arterial branches, regional composite overviews like `mastication-hyoid-deep`, `cranial-orbital-pharyngeal-laryngeal-tongue`, and composite tendon sheath/bursa groups in `connective.json`) should be audited first by an anatomy educator/clinician.
2. **Hindi Depth Expansion:** UI controls, 60+ core structure titles/summaries, 7 joints, 39 exercises, and top `whatItDoes` explanations are localized into Hindi; detailed Medical origin/insertion/nerve/blood arrays and Trainer multi-bullet cues still display in English below the Hindi header/summary (intentional per `QUESTIONS.md` `#4` for anatomical terminology accuracy, though Trainer bullets could optionally be translated later).
3. **Quiz 3D Tap Layer Independence:** During `3D Tap`, users should ensure covering layers aren't toggled over target structures (the `"Prepare layer & center camera"` helper cleanly handles this when clicked).
4. **Reference Model Scope:** Geometry depicts a single adult male Z-Anatomy / BodyParts3D reference (`CC BY-SA 4.0`). Supporting female pelvic/musculoskeletal morphs remains a future enhancement.
5. **Before Publishing / Hosting (`atlas.ryvom.in`):**
   - Run a real physical mid-range smartphone GPU test over production HTTPS hosting to confirm hardware WebGL frame rates and PWA installability.
   - Ensure `CREDITS.md` and the `CC BY-SA 4.0` ShareAlike attribution accompany the static deployment and any redistributed derivative `.glb` assets.
