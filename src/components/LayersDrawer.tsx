import { Layers, RotateCcw, X } from 'lucide-react';
import { DEFAULT_LAYERS, type LayerToggleState } from '../utils/structureLookup';
import type { LayerId, ModelManifest } from '../types/anatomy';

interface Props {
  open: boolean;
  layers: LayerToggleState;
  explode: number;
  hiddenCount: number;
  loadingLayers: LayerId[];
  manifest: ModelManifest;
  onClose: () => void;
  onToggleLayer: (key: keyof LayerToggleState) => void;
  onSetPreset: (preset: LayerToggleState) => void;
  onSetExplode: (val: number) => void;
  onUnhideAll: () => void;
}

const LAYER_ITEMS: Array<{
  key: keyof LayerToggleState;
  label: string;
  dot: string;
  glb?: LayerId;
}> = [
  { key: 'muscles-superficial', label: 'Muscles (Superficial)', dot: '#b93836', glb: 'muscles-superficial' },
  { key: 'muscles-deep', label: 'Muscles (Deep)', dot: '#7f2428', glb: 'muscles-deep' },
  { key: 'bones', label: 'Bones & Cartilage', dot: '#d8ceb4', glb: 'bones' },
  { key: 'joints-capsules', label: 'Joints & Capsules', dot: '#669eb3', glb: 'joints-ligaments' },
  { key: 'ligaments', label: 'Ligaments', dot: '#cfc4aa', glb: 'joints-ligaments' },
  { key: 'tendons', label: 'Tendons & Retinacula', dot: '#ded7c8', glb: 'tendons-fascia' },
  { key: 'fascia', label: 'Fascia & Bursae', dot: '#94a3b8', glb: 'tendons-fascia' },
  { key: 'attachments', label: 'Origin / Insertion', dot: '#0284c7', glb: 'attachments' },
  { key: 'jointPins', label: 'Joint Hotspot Pins', dot: '#38bdf8' }
];

export function LayersDrawer({
  open,
  layers,
  explode,
  hiddenCount,
  loadingLayers,
  manifest,
  onClose,
  onToggleLayer,
  onSetPreset,
  onSetExplode,
  onUnhideAll
}: Props) {
  return (
    <aside
      className={`layers-drawer panel-glass ${open ? 'is-open' : ''}`}
      aria-label="Anatomy layers"
    >
      <div className="drawer-header">
        <div className="drawer-title">
          <Layers size={16} />
          <span>Anatomical Layers</span>
        </div>
        <button
          type="button"
          className="icon-btn mobile-only"
          onClick={onClose}
          aria-label="Close layers"
        >
          <X size={18} />
        </button>
      </div>

      <div className="preset-row" role="group" aria-label="Layer presets">
        <button
          type="button"
          className="preset-chip"
          onClick={() => onSetPreset(DEFAULT_LAYERS)}
        >
          Athletic
        </button>
        <button
          type="button"
          className="preset-chip"
          onClick={() =>
            onSetPreset({
              'muscles-superficial': false,
              'muscles-deep': true,
              bones: true,
              'joints-capsules': false,
              ligaments: false,
              tendons: false,
              fascia: false,
              attachments: false,
              jointPins: true
            })
          }
        >
          Deep Core
        </button>
        <button
          type="button"
          className="preset-chip"
          onClick={() =>
            onSetPreset({
              'muscles-superficial': false,
              'muscles-deep': false,
              bones: true,
              'joints-capsules': true,
              ligaments: true,
              tendons: false,
              fascia: false,
              attachments: false,
              jointPins: true
            })
          }
        >
          Joints Lab
        </button>
        <button
          type="button"
          className="preset-chip"
          onClick={() =>
            onSetPreset({
              'muscles-superficial': true,
              'muscles-deep': true,
              bones: true,
              'joints-capsules': true,
              ligaments: true,
              tendons: true,
              fascia: false,
              attachments: false,
              jointPins: true
            })
          }
        >
          All
        </button>
      </div>

      <div className="layer-list">
        {LAYER_ITEMS.map((item) => {
          const active = layers[item.key];
          const isLoading = item.glb ? loadingLayers.includes(item.glb) : false;
          const mb = item.glb
            ? `${(manifest.layers[item.glb].bytes / 1e6).toFixed(1)} MB`
            : 'Pins';

          return (
            <label
              key={item.key}
              className={`layer-row ${active ? 'is-active' : ''}`}
            >
              <span className="layer-meta">
                <span className="layer-dot" style={{ background: item.dot }} />
                <span className="layer-label">{item.label}</span>
                <span className="layer-size">{isLoading ? 'Loading…' : mb}</span>
              </span>
              <input
                type="checkbox"
                checked={active}
                onChange={() => onToggleLayer(item.key)}
                aria-label={`Toggle ${item.label}`}
              />
            </label>
          );
        })}
      </div>

      <div className="explode-box">
        <div className="explode-head">
          <label htmlFor="explode-slider">Layer Separation</label>
          <span>{Math.round(explode * 100)}%</span>
        </div>
        <input
          id="explode-slider"
          type="range"
          min={0}
          max={100}
          value={Math.round(explode * 100)}
          onChange={(e) => onSetExplode(Number(e.target.value) / 100)}
        />
      </div>

      {hiddenCount > 0 && (
        <button type="button" className="unhide-btn" onClick={onUnhideAll}>
          <RotateCcw size={14} />
          <span>Show {hiddenCount} hidden structures</span>
        </button>
      )}
    </aside>
  );
}
