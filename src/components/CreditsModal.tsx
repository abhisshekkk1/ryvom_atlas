import { ExternalLink, ShieldAlert, X } from 'lucide-react';
import type { ModelManifest } from '../types/anatomy';

interface Props {
  open: boolean;
  manifest: ModelManifest | null;
  onClose: () => void;
}

export function CreditsModal({ open, manifest, onClose }: Props) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="credits-title">
      <div className="modal-card panel-glass">
        <div className="modal-header">
          <div>
            <span className="eyebrow">OPEN ASSETS &amp; HONESTY POLICY</span>
            <h2 id="credits-title">Credits, Licences &amp; Verification</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close credits">
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="disclaimer-box">
            <ShieldAlert size={18} />
            <div>
              <strong>Educational Resource Only — Not Medical Advice</strong>
              <p>
                Ryvom Atlas is built for fitness learners, coaches, and anatomy students. It is not
                a diagnostic, clinical, or rehabilitation prescription tool. All anatomical and
                research summaries are labeled clearly as{' '}
                <em>&ldquo;AI-checked vs cited sources · Not clinician-reviewed&rdquo;</em> unless
                explicitly audited by a qualified specialist.
              </p>
            </div>
          </div>

          <section className="credits-section">
            <h3>3D Anatomy Geometry (CC BY-SA 4.0)</h3>
            <p>
              <strong>Z-Anatomy 1.0 (Human Male Reference)</strong> — Sculpted and organized by
              Gauthier Kervyn, derived from <strong>BodyParts3D 4.0</strong> (© The Database Center
              for Life Science).
            </p>
            <ul>
              <li>
                <strong>Z-Anatomy Licence:</strong> CC BY-SA 4.0 (pre-2027 FBX release:{' '}
                <code>MuscularSystem100.fbx</code>, <code>SkeletalSystem100.fbx</code>,{' '}
                <code>Joints100.fbx</code>; visceral/NC sensory files excluded).
              </li>
              <li>
                <strong>BodyParts3D Attribution:</strong> &ldquo;BodyParts3D, © The Database Center
                for Life Science licensed under CC Attribution 4.0 International.&rdquo;
              </li>
              <li>
                <strong>Adaptations:</strong> Converted FBX → glTF Binary (<code>.glb</code>),
                removed Blender helper label meshes, separated into 6 on-demand layers, simplified
                with <code>meshoptimizer</code>, quantized, and compressed with{' '}
                <code>EXT_meshopt_compression</code>.
              </li>
              {manifest && (
                <li>
                  <strong>Packaged Assets:</strong> {manifest.totalMeshes.toLocaleString()} meshes ·{' '}
                  {manifest.totalTriangles.toLocaleString()} triangles ·{' '}
                  {(manifest.totalBytes / 1e6).toFixed(2)} MB across 6 on-demand GLB files.
                </li>
              )}
            </ul>
            <div className="link-row">
              <a
                href="https://github.com/Z-Anatomy/Unity-app_Z-Anatomy/tree/PC-Version/Z-Anatomy%20PC/Assets/Models/1.0%20Models"
                target="_blank"
                rel="noreferrer"
              >
                Z-Anatomy Source Models <ExternalLink size={13} />
              </a>
              <a
                href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html"
                target="_blank"
                rel="noreferrer"
              >
                BodyParts3D 4.0 Licence <ExternalLink size={13} />
              </a>
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY-SA 4.0 Deed <ExternalLink size={13} />
              </a>
            </div>
          </section>

          <section className="credits-section">
            <h3>Reference Viewer &amp; Software Libraries</h3>
            <ul>
              <li>
                <strong>ashemag/human-atlas</strong> (MIT License) — Studied architecture; adapted{' '}
                <code>PointerTap</code> tap-vs-drag disambiguation and studio lighting approach.{' '}
                <a
                  href="https://github.com/ashemag/human-atlas"
                  target="_blank"
                  rel="noreferrer"
                >
                  Repository <ExternalLink size={12} />
                </a>
              </li>
              <li>
                <strong>Three.js</strong> (MIT), <strong>@gltf-transform</strong> (MIT),{' '}
                <strong>meshoptimizer</strong> (MIT), <strong>React</strong> (MIT),{' '}
                <strong>Lucide Icons</strong> (ISC).
              </li>
            </ul>
          </section>

          <section className="credits-section">
            <h3>Reference Scope &amp; Limitations</h3>
            <p>
              The 3D mesh depicts an adult male reference anatomy and does not capture individual
              anatomical variations, sex-specific pelvic differences, or tissue pathology.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
