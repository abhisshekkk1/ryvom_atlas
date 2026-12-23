# Open Questions & Chosen Defaults — Ryvom Atlas

Questions that did not require stopping work are logged here with the sensible default chosen so development continues smoothly.

1. **Z-Anatomy Licence Scope (CC BY-SA 4.0 ShareAlike & 2027 Note)**
   - **Context:** BodyParts3D 4.0 is pure **CC BY 4.0**, whereas Z-Anatomy's `MuscularSystem100.fbx`, `SkeletalSystem100.fbx`, and `Joints100.fbx` (which add *latissimus dorsi*, *rectus abdominis*, *internal/transversus abdominis*, joint capsules, ligaments like ACL/PCL/MCL/LCL, and 3D origin/insertion surface patches) are **CC BY-SA 4.0** (pre-2027 commits, March 2023). Z-Anatomy's `Z-LICENSE` doc notes ShareAlike requires sharing modified models and the viewer code integrated with them under CC BY-SA 4.0, and notes assets released from 2027 use CC-BY-NC-SA 4.0. (We excluded Z-Anatomy's visceral/sensory files that contain third-party CC-BY-NC models.)
   - **Default Chosen:** Use Z-Anatomy's 2023 musculoskeletal & joint `.fbx` models (CC BY-SA 4.0) converted to compressed `.glb` layers with full attribution in `CREDITS.md` and the Credits page, keeping the app open-source compatible under CC BY-SA 4.0. If you later want a proprietary codebase without ShareAlike obligations, only the Z-Anatomy-specific meshes would need to be replaced with pure CC BY 4.0 equivalents.

2. **Target Default Body Pose & Reference Anatomy**
   - **Context:** BodyParts3D / Z-Anatomy 1.0 provides an adult male reference mesh.
   - **Default Chosen:** Clearly disclose on the Credits / About panel that the 3D geometry is an adult male anatomical reference (BodyParts3D / Z-Anatomy) and does not capture all individual anatomical variations; note female/variation coverage as a future enhancement.

3. **Clinical & Expert Review Labelling**
   - **Context:** No medical professional or certified strength coach has manually audited the generated content yet.
   - **Default Chosen:** Label all verified records explicitly as **"AI-checked against cited sources · Not clinician-reviewed"** in both JSON (`reviewStatus`) and the UI, and include a clear educational disclaimer (`Educational resource only — not medical advice`).

4. **Hindi Terminology Balance**
   - **Context:** Medical students in India typically study standard Latin/English anatomical names (e.g., *Pectoralis major*) even when reading explanations or cues in Hindi.
   - **Default Chosen:** Translate UI controls, plain-language explanations, exercise cues, and common mistakes into natural Hindi (Devanagari), while retaining standard English/Latin anatomical names in parentheses for clarity.
