# Ryvom Atlas — Master Build Plan (`atlas.ryvom.in`)

Interactive 3D anatomy and resistance-training atlas built with Vite, TypeScript, and Three.js. Mobile-first, static hosting, zero login/backend in v1, JSON content separated from code with JSON Schemas.

> **Disclaimer:** Educational resource only — not medical, diagnostic, or clinical advice. Content verification labels distinguish `"AI-checked against cited sources"` from `"Expert-reviewed"`.

---

## Architecture Overview

- **Frontend:** Vite + React + TypeScript + Three.js (`GLTFLoader` + `MeshoptDecoder`, `OrbitControls`, `RoomEnvironment` PMREM lighting).
- **3D Geometry Pipeline:**
  - Source models: **Z-Anatomy 1.0** (`MuscularSystem100.fbx`, `SkeletalSystem100.fbx`, `Joints100.fbx` — derived from **BodyParts3D 4.0**, CC BY-SA 4.0 pre-2027 commits).
  - Converted via `fbx2gltf` -> split into compressed `.glb` layers with `@gltf-transform` (`weld`, `simplify` bounded quadric error, `quantize`, `EXT_meshopt_compression`) and loaded **on demand**:
    - `muscles-superficial.glb` (initial)
    - `bones.glb` (initial / toggleable skeleton)
    - `muscles-deep.glb` (on demand)
    - `joints-ligaments.glb` (on demand: joint capsules, articular discs/menisci, ligaments)
    - `tendons-fascia.glb` (on demand: tendons, bursae, fascia/aponeuroses)
    - `attachments.glb` (on demand: 3D origin & insertion patches on bone for Medical mode)
- **Content & Schema:** `schemas/*.schema.json` + `src/data/*.json` separated from UI/viewer code.
- **Verification Loop (repeated after every phase):**
  1. Code: `tsc --noEmit`, lint, unit tests, production build (`npm run build`).
  2. Browser: automated Playwright checks on desktop (`1280×800`) and phone (`390×844`, `320×568`) — console errors, broken links, 44px tap targets, screenshots.
  3. Content: verify every anatomical fact against 2 reliable sources recorded in JSON.
  4. Studies: fetch & inspect every paper (title, authors, year, URL/DOI, population, limits).
  5. Gaps: diff 3D manifest structures vs content JSON into `GAPS.md`.
  6. Persona review: review as Medical Student, Personal Trainer, and Beginner; fix top issues.
  7. Performance & Accessibility: measure load time & FPS on throttled mobile CPU/network profile; audit keyboard navigation & WCAG contrast.

---

## Phases, Tasks, and Acceptance Tests

### Phase 0 — Project Setup, Model Pipeline & Schemas
- **Tasks:**
  - Initialize Vite + React + TypeScript + Three.js + Vitest + ESLint + Playwright toolchain.
  - Build `scripts/build-models.mjs` to split Z-Anatomy FBX->GLB assets into compressed, quantized, meshopt-compressed `.glb` layers + `public/models/manifest.json` (stripping `.j`/`.t`/`.i` Blender label helpers and separating `.o`/`.e` origin/insertion zones).
  - Define JSON Schemas (`schemas/structure.schema.json`, `schemas/joint.schema.json`, `schemas/evidence.schema.json`, `schemas/exercise.schema.json`) and schema validator (`scripts/validate-content.mjs`).
  - Create initial `CREDITS.md` and `QUESTIONS.md`.
- **Acceptance Tests:**
  - All 6 `.glb` layers load in Three.js with `MeshoptDecoder`; total compressed asset size is compact (<18 MB all layers combined; initial superficial + bones <6 MB).
  - `manifest.json` has 0 label-only `.j`/`.t`/`.i` stray nodes and 100% valid world bounds.
  - `npm run validate` and `npm run check` pass.

### Phase 1 — Core 3D Viewer & Layer Engine
- **Tasks:**
  - Implement `AtlasViewer` (Three.js WebGL2/WebGL, `OrbitControls`, `PointerTap` tap-vs-drag, smooth camera framing & reset, studio lighting, 4 camera presets: 3/4, Front, Back, Side).
  - Implement interaction controls: tap to select (highlighting bilateral or individual mesh), **Isolate** (hide surrounding or dim ghost skeleton), **Hide selected** & **Show all hidden**, **Search** (fuzzy search across structures, muscles, joints, exercises), **Reset**.
  - Implement **On-demand Layer Loading** UI: Superficial Muscles, Deep Muscles, Bones & Cartilage, Joints & Capsules, Ligaments, Tendons & Bursae, Fascia (off by default), plus 3D Attachment Zones toggle.
  - Build mobile-first responsive shell (bottom sheet on mobile, right inspector on desktop, top search & mode toggle, educational disclaimer banner, Credits modal/page).
- **Acceptance Tests:**
  - Rotate, zoom, tap-to-select, isolate, hide, search, and reset work smoothly on desktop (`1280×800`) and phone (`390×844`, `320×568`) with 0 console errors.
  - Toggling Deep Muscles or Joints/Ligaments triggers network fetch ONLY on demand and renders cleanly.

### Phase 2 — One Complete Muscle Vertical Slice (Chest: Pectoralis Major + Pectoralis Minor + Serratus Anterior)
- **Tasks:**
  - Author full schema-validated JSON content for **Pectoralis major** (clavicular, sternocostal, abdominal heads), plus **Pectoralis minor** and **Serratus anterior** so the entire anterior chest works end-to-end.
  - Support all 3 user modes (**General**, **Trainer**, **Medical**):
    - General: plain-language overview, what it does, top exercises, common mistakes.
    - Trainer: sets, reps, frequency, form cues, regressions, progressions, alternatives.
    - Medical: origin, insertion, nerve supply, blood supply, actions, joint type/ROM context, clinical notes, plus **3D Origin & Insertion highlight button** (`attachments.glb`), verified against 2 reliable sources.
  - Link chest muscles to related joints (Glenohumeral, Scapulothoracic/AC/SC) and exercises (Bench Press, Incline Dumbbell Press, Push-Up, Cable Fly).
  - Surface "AI-checked against cited sources (not expert-reviewed)" status and `"needs review"` indicators if anything is unverified.
- **Acceptance Tests:**
  - Tapping any head of Pectoralis major (left or right) opens the chest entry across General / Trainer / Medical modes, shows exercises & related joints, and highlights 3D origin/insertion zones in Medical mode.
  - Content facts checked against 2 opened reliable sources (e.g., OpenStax Anatomy & Physiology 2e + NCBI StatPearls / Terminologia Anatomica).

### Phase 3 — All Major Training & Clinical Muscles
- **Tasks:**
  - Author complete 3-mode verified JSON records + link all 3D mesh nodes for all major muscle groups:
    - **Chest:** Pectoralis major, Pectoralis minor, Serratus anterior
    - **Shoulders & Rotator Cuff:** Deltoid (anterior/lateral/posterior), Supraspinatus, Infraspinatus, Teres minor, Subscapularis, Teres major
    - **Back & Neck:** Trapezius (upper/middle/lower), Latissimus dorsi, Rhomboids (major/minor), Levator scapulae, Erector spinae (iliocostalis, longissimus, spinalis), Multifidus, Quadratus lumborum, Sternocleidomastoid
    - **Arms & Forearms:** Biceps brachii (long/short), Brachialis, Coracobrachialis, Triceps brachii (long/lateral/medial), Brachioradialis, Pronator teres, Flexor carpi radialis/ulnaris, Extensor carpi radialis/ulnaris
    - **Core:** Rectus abdominis, External oblique, Internal oblique, Transversus abdominis, Diaphragm
    - **Hips & Glutes:** Gluteus maximus, Gluteus medius, Gluteus minimus, Iliopsoas (psoas major + iliacus), Tensor fasciae latae (+ IT band), Piriformis
    - **Thigh:** Quadriceps (Rectus femoris, Vastus lateralis, Vastus medialis, Vastus intermedius), Sartorius, Hamstrings (Biceps femoris, Semitendinosus, Semimembranosus), Adductors (Magnus, Longus, Brevis, Gracilis, Pectineus)
    - **Lower Leg:** Gastrocnemius, Soleus (+ Calcaneal tendon), Tibialis anterior, Tibialis posterior, Fibularis longus & brevis
  - Run `GAPS.md` comparison between `manifest.json` muscles and `muscles.json`.
- **Acceptance Tests:**
  - Every major muscle above is selectable in 3D & search, switches cleanly across General/Trainer/Medical modes, links to exercises & joints, and cites 2 verified sources.

### Phase 4 — Major Joints, Ligaments, Tendons & Lift Mechanics
- **Tasks:**
  - Author schema-validated `joints.json` for major joints: **Glenohumeral (Shoulder)**, **Elbow (Humeroulnar/Humeroradial/PRUJ)**, **Wrist (Radiocarpal)**, **Spine (Cervical / Thoracic / Lumbar)**, **Hip (Coxofemoral)**, **Knee (Tibiofemoral & Patellofemoral)**, **Ankle (Talocrural & Subtalar)**.
  - Render clickable 3D joint hotspots + map Z-Anatomy's `joints-ligaments.glb` meshes (ACL, PCL, MCL, LCL, menisci, labra, rotator cuff/capsule ligaments, ATFL/CFL/deltoid ligaments, intervertebral discs) to joint records and ligament records.
  - Tap-a-joint view: joint type, ROM norms, movements (flexion/extension/abduction/rotation), **muscles producing each movement** (clickable to jump to the muscle!), and **form in major lifts** (Bench Press, Overhead Press, Barbell Row/Pull-up, Squat, Romanian Deadlift, Lunge/Calf Raise).
- **Acceptance Tests:**
  - Tapping a joint pin OR a joint ligament/capsule mesh opens the Joint panel with movements, agonist muscles (clickable), and major lift form cues.

### Phase 5 — Evidence Cards (PubMed / PMC / Systematic Reviews Verified)
- **Tasks:**
  - Query PubMed / PMC / Crossref directly to retrieve and read real systematic reviews, meta-analyses, and landmark RCTs on training & biomechanics (e.g., hypertrophy volume/frequency, ROM/stretched-position training, bench grip/incline angle for pecs, squat depth & knee health, rotator cuff/scapular training, creatine/protein or warm-up/stretching myths, Nordic curls/hamstrings, Achilles tendinopathy loading).
  - Author `evidence.json` matching `evidence.schema.json`: `question`, `shortAnswer`, `evidenceStrength` (`Strong` | `Moderate` | `Emerging` | `Mixed`), `whoWasStudied`, `limits`, `citation` (exact title, authors, journal, year, verified DOI/PubMed link), `linkedStructures`, `linkedExercises`, `verificationStatus`.
  - Integrate Evidence Cards inside Muscle/Joint/Exercise panels AND a dedicated **Evidence Library** drawer/tab filterable by topic & strength.
- **Acceptance Tests:**
  - 100% of papers verified by fetching live PubMed/PMC/DOI records; automated link & citation consistency check passes.

### Phase 6 — Bones, Ligaments, Tendons & Smaller Structures + Gap Filling
- **Tasks:**
  - Author `bones.json` and `connective.json` covering all major bones (clavicle, scapula, sternum, ribs, vertebrae, humerus, radius, ulna, hand bones, pelvis/hip bone, sacrum, femur, patella, tibia, fibula, foot bones) and key ligaments/tendons/fascia (ACL, PCL, MCL, LCL, menisci, glenoid/acetabular labra, calcaneal tendon, iliotibial tract, linea alba, thoracolumbar fascia, rotator cuff/patellar/plantar structures).
  - Ensure **every** remaining mesh in `manifest.json` (277 bones, 462 muscle meshes, 413 joint/ligament meshes, 221 tendon/fascia meshes) resolves to either a dedicated entry or an explicit anatomical group/region fallback with honest labeling (`"Group overview"` vs `"Dedicated entry"`) and record any remaining granular sub-structures in `GAPS.md`.
- **Acceptance Tests:**
  - Clicking ANY visible mesh in the 3D scene yields a meaningful, accurate panel (zero dead clicks or `"undefined"`).
  - `GAPS.md` is audited and prioritized items are filled.

### Phase 7 — Polish & Value-Add Features + Full Multi-Persona & Perf/A11y Audit
- **Tasks:**
  - **Quiz Mode:** Interactive 3D "Tap the Structure" + Trainer/Medical MCQ quizzes by body region/mode, with score & explanations.
  - **Compare Two Exercises:** Side-by-side muscle activation/role, joint demands, equipment, regressions/progressions, and linked evidence cards.
  - **Hindi Language (`hi`):** Toggleable English / Hindi (`EN | हिं`) UI, anatomy names (with Latin/English preserved for medical clarity), and core explanations.
  - **Offline Support:** Web App Manifest + Service Worker caching static assets, JSON data, and fetched `.glb` layers with an offline-ready indicator.
  - **Shareable Links:** Deep-link URL state (`?s=<id>&m=<mode>&l=<layers>&lang=<en|hi>`) + "Copy share link" button.
  - **Credits Page:** Complete interactive Credits & Licences modal/page matching `CREDITS.md`.
  - **Full Audit:** Medical Student / Trainer / Beginner walkthroughs, throttled mobile CPU/network performance & FPS check, WCAG contrast & full keyboard navigation check.
- **Acceptance Tests:**
  - Type check, lint, unit tests, schema validation, production build, and desktop + mobile Playwright verification (with screenshots) all pass cleanly.
