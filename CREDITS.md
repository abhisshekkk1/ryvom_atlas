# Credits & Open Asset Licences — Ryvom Atlas

Ryvom Atlas is an educational 3D anatomy and resistance-training explorer. All third-party 3D models, anatomical ontologies, code patterns, and open references used in this project are credited below with their exact sources and licences.

---

## 3D Anatomy Models

### 1. Z-Anatomy (Human Male Reference Atlas 1.0)
- **Source:** [Z-Anatomy/Unity-app_Z-Anatomy (`Z-Anatomy PC/Assets/Models/1.0 Models`, branch `PC-Version`, 2023 commits)](https://github.com/Z-Anatomy/Unity-app_Z-Anatomy/tree/PC-Version/Z-Anatomy%20PC/Assets/Models/1.0%20Models)
- **Files Used:** `MuscularSystem100.fbx`, `SkeletalSystem100.fbx`, `Joints100.fbx`
- **Authors:** Kousaku Okubo (original BodyParts3D geometry), Gauthier Kervyn (Z-Anatomy sculpting, additions, hierarchy, origin/insertion surface zones).
- **Licence:** **Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** (per Z-Anatomy `Resources/Models/License.txt` and `Z-LICENSE` for assets shared prior to 2027).
- **Important ShareAlike Note:** Derivative 3D models (`.glb` compressed layers in `public/models/`) and integrated viewer files remain governed by CC BY-SA 4.0. Note that Z-Anatomy's `VisceralSystem100.fbx` and sensory/ear sub-models (which include third-party CC-BY-NC assets) are **NOT** included in Ryvom Atlas.
- **Adaptations:** Converted from FBX to glTF Binary (`.glb`) via `fbx2gltf`; stripped Blender UI label/landmark helper meshes (`.j`, `.t`, `.i`); grouped into on-demand layers (`muscles-superficial.glb`, `muscles-deep.glb`, `bones.glb`, `joints-ligaments.glb`, `tendons-fascia.glb`, `attachments.glb`); welded vertices, bounded quadric mesh simplification, quantized attributes, and compressed with `EXT_meshopt_compression` via `@gltf-transform`.

### 2. BodyParts3D (Foundational Reference Dataset)
- **Source:** [DBCLS BodyParts3D 4.0 Archive](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)
- **Attribution:** *"BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"* ([License](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html), updated 2025-02-27; legacy OBJ files carried CC BY-SA 2.1 Japan).
- **Publication:** Mitsuhashi N. et al. (2009), *BodyParts3D: 3D structure database for anatomical concepts*, Nucleic Acids Research, https://doi.org/10.1093/nar/gkn613.

---

## Reference Code & Viewer Inspiration

### 1. `ashemag/human-atlas`
- **Source:** [github.com/ashemag/human-atlas](https://github.com/ashemag/human-atlas)
- **Code Licence:** **MIT License** (`Copyright (c) 2026 ashemag`).
- **Usage:** Studied architecture and adapted clean utility patterns (notably the `PointerTap` tap-vs-drag/multitouch disambiguation helper and Three.js `RoomEnvironment` studio lighting setup). Geometry in Ryvom Atlas uses compressed `.glb` (`GLTFLoader` + `MeshoptDecoder`) rather than `human-atlas`'s custom `.bin` GPU texture pipeline.

---

## Open Libraries & Runtime Dependencies
*(Populated automatically / kept in sync with `package.json`)*
- **Three.js** — MIT License
- **meshoptimizer** — MIT License
- **@gltf-transform/core, extensions, functions** — MIT License
- **React & React DOM** — MIT License
- **Lucide Icons** — ISC License
- **Vite & TypeScript** — MIT / Apache-2.0 Licenses

---

## Anatomical & Scientific Sources
- Anatomical reference texts and peer-reviewed studies are cited directly inside each JSON record (`src/data/*.json`) and surfaced in the UI alongside verification status (`AI-checked against cited sources` vs `Expert-reviewed`).
