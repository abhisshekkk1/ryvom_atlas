import type {
  JointRecord,
  LayerId,
  ManifestNode,
  ModelManifest,
  StructureRecord,
  SubLayerId
} from '../types/anatomy';

export interface LayerToggleState {
  'muscles-superficial': boolean;
  'muscles-deep': boolean;
  bones: boolean;
  'joints-capsules': boolean;
  ligaments: boolean;
  tendons: boolean;
  fascia: boolean;
  attachments: boolean;
  jointPins: boolean;
}

export const DEFAULT_LAYERS: LayerToggleState = {
  'muscles-superficial': true,
  'muscles-deep': false,
  bones: true,
  'joints-capsules': false,
  ligaments: false,
  tendons: true,
  fascia: false,
  attachments: false,
  jointPins: true
};

export function subLayerToToggleKey(layer: LayerId, subLayer: SubLayerId): keyof LayerToggleState {
  if (layer === 'muscles-superficial') return 'muscles-superficial';
  if (layer === 'muscles-deep') return 'muscles-deep';
  if (layer === 'bones') return 'bones';
  if (layer === 'attachments') return 'attachments';
  if (layer === 'joints-ligaments') {
    return subLayer === 'ligaments' ? 'ligaments' : 'joints-capsules';
  }
  if (layer === 'tendons-fascia') {
    if (subLayer === 'fascia' || subLayer === 'bursae') return 'fascia';
    return 'tendons';
  }
  return 'tendons';
}

export function requiredGlbForToggle(key: keyof LayerToggleState): LayerId | null {
  switch (key) {
    case 'muscles-superficial':
      return 'muscles-superficial';
    case 'muscles-deep':
      return 'muscles-deep';
    case 'bones':
      return 'bones';
    case 'joints-capsules':
    case 'ligaments':
      return 'joints-ligaments';
    case 'tendons':
    case 'fascia':
      return 'tendons-fascia';
    case 'attachments':
      return 'attachments';
    case 'jointPins':
      return null;
  }
}

export function formatMeshDisplayName(nodeName: string): { label: string; sideLabel: string } {
  let clean = nodeName.trim();
  let sideLabel = '';
  if (clean.endsWith('.r')) {
    clean = clean.slice(0, -2);
    sideLabel = 'Right';
  } else if (clean.endsWith('.l')) {
    clean = clean.slice(0, -2);
    sideLabel = 'Left';
  }
  clean = clean.replace(/^\((.+)\)$/, '$1');
  return { label: clean, sideLabel };
}

export function buildPatternIndex<T extends { id: string; meshPatterns: string[] }>(
  records: T[]
): Array<{ record: T; regexes: RegExp[] }> {
  return records.map((record) => ({
    record,
    regexes: record.meshPatterns.map((p) => new RegExp(p, 'i'))
  }));
}

export function findRecordForNode<T extends { id: string; meshPatterns: string[] }>(
  nodeName: string,
  indexed: Array<{ record: T; regexes: RegExp[] }>
): T | null {
  for (const item of indexed) {
    if (item.regexes.some((rx) => rx.test(nodeName))) {
      return item.record;
    }
  }
  return null;
}

export function findMatchingNodeNames(
  patterns: string[],
  manifest: ModelManifest | null,
  allowedLayers?: LayerId[]
): string[] {
  if (!manifest) return [];
  const regexes = patterns.map((p) => new RegExp(p, 'i'));
  return manifest.nodes
    .filter((n) => (!allowedLayers || allowedLayers.includes(n.layer)) && regexes.some((rx) => rx.test(n.nodeName)))
    .map((n) => n.nodeName);
}

export interface SearchHit {
  kind: 'structure' | 'joint' | 'mesh' | 'exercise';
  id: string;
  title: string;
  subtitle: string;
  layer?: LayerId;
  nodeName?: string;
}

export function searchAtlas(
  query: string,
  structures: StructureRecord[],
  joints: JointRecord[],
  manifest: ModelManifest | null,
  limit = 40
): SearchHit[] {
  const q = query.trim().toLowerCase();
  const hits: Array<{ score: number; hit: SearchHit }> = [];

  for (const j of joints) {
    const hay = `${j.name} ${j.latinName ?? ''} ${j.region} ${j.jointType}`.toLowerCase();
    if (!q || hay.includes(q)) {
      const exact = q && j.name.toLowerCase().startsWith(q) ? 0 : 1;
      hits.push({
        score: exact,
        hit: {
          kind: 'joint',
          id: j.id,
          title: j.name,
          subtitle: `Joint · ${j.jointType}`
        }
      });
    }
  }

  for (const s of structures) {
    const hay = `${s.name} ${s.latinName ?? ''} ${(s.aliases ?? []).join(' ')} ${s.region} ${s.category}`.toLowerCase();
    if (!q || hay.includes(q)) {
      const starts = q && s.name.toLowerCase().startsWith(q) ? 0 : 2;
      hits.push({
        score: starts,
        hit: {
          kind: 'structure',
          id: s.id,
          title: s.name,
          subtitle: `${s.category.charAt(0).toUpperCase() + s.category.slice(1)} · ${s.region.replace('-', ' ')}`,
          layer: s.layer
        }
      });
    }
  }

  if (manifest && q.length >= 2) {
    const seenBase = new Set(hits.map((h) => h.hit.title.toLowerCase()));
    for (const n of manifest.nodes) {
      if (n.layer === 'attachments') continue;
      const { label, sideLabel } = formatMeshDisplayName(n.nodeName);
      if (label.toLowerCase().includes(q) && !seenBase.has(label.toLowerCase())) {
        seenBase.add(label.toLowerCase());
        hits.push({
          score: 5,
          hit: {
            kind: 'mesh',
            id: n.nodeName,
            title: sideLabel ? `${label} (${sideLabel})` : label,
            subtitle: `3D Mesh · ${n.layer}`,
            layer: n.layer,
            nodeName: n.nodeName
          }
        });
      }
    }
  }

  hits.sort((a, b) => a.score - b.score || a.hit.title.localeCompare(b.hit.title));
  return hits.slice(0, limit).map((h) => h.hit);
}

export function computeBoundsForNodes(nodes: ManifestNode[]): {
  min: [number, number, number];
  max: [number, number, number];
  center: [number, number, number];
} | null {
  if (nodes.length === 0) return null;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const n of nodes) {
    for (let i = 0; i < 3; i++) {
      if (n.bounds[0][i] < min[i]) min[i] = n.bounds[0][i];
      if (n.bounds[1][i] > max[i]) max[i] = n.bounds[1][i];
    }
  }
  return {
    min,
    max,
    center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
  };
}
