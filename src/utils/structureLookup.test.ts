import { describe, expect, it } from 'vitest';
import musclesJson from '../data/muscles.json';
import bonesJson from '../data/bones.json';
import connectiveJson from '../data/connective.json';
import jointsJson from '../data/joints.json';
import evidenceJson from '../data/evidence.json';
import exercisesJson from '../data/exercises.json';
import quizJson from '../data/quiz.json';
import hiJson from '../data/i18n/hi.json';
import manifestJson from '../../public/models/manifest.json';
import {
  buildPatternIndex,
  formatMeshDisplayName,
  searchAtlas,
  subLayerToToggleKey
} from './structureLookup';
import type { JointRecord, ModelManifest, StructureRecord } from '../types/anatomy';

describe('structureLookup', () => {
  it('formats left and right Z-Anatomy mesh names cleanly', () => {
    expect(formatMeshDisplayName('Clavicular head of pectoralis major muscle.r')).toEqual({
      label: 'Clavicular head of pectoralis major muscle',
      sideLabel: 'Right'
    });
    expect(formatMeshDisplayName('(Abdominal part of pectoralis major muscle).l')).toEqual({
      label: 'Abdominal part of pectoralis major muscle',
      sideLabel: 'Left'
    });
    expect(formatMeshDisplayName('Body of sternum')).toEqual({
      label: 'Body of sternum',
      sideLabel: ''
    });
  });

  it('maps sublayers to UI layer toggles', () => {
    expect(subLayerToToggleKey('joints-ligaments', 'ligaments')).toBe('ligaments');
    expect(subLayerToToggleKey('joints-ligaments', 'capsules')).toBe('joints-capsules');
    expect(subLayerToToggleKey('tendons-fascia', 'fascia')).toBe('fascia');
    expect(subLayerToToggleKey('tendons-fascia', 'tendons')).toBe('tendons');
  });

  it('searches structures and joints cleanly', () => {
    const mockStructures: StructureRecord[] = [
      {
        id: 'pectoralis-major',
        name: 'Pectoralis major',
        category: 'muscle',
        layer: 'muscles-superficial',
        region: 'chest',
        meshPatterns: ['pectoralis major'],
        reviewStatus: 'ai-checked',
        sources: [],
        general: { summary: 'Chest', whatItDoes: 'Presses', bestExercises: [], commonMistakes: [] },
        trainer: { sets: '3', reps: '8', frequency: '2x', formCues: [], regressions: [], progressions: [], alternatives: [] },
        medical: { origin: ['Clavicle'], insertion: ['Humerus'], nerveSupply: 'Pectoral', bloodSupply: 'Thoracoacromial', actions: ['Adduction'], clinicalNotes: ['None'] }
      }
    ];
    const mockJoints: JointRecord[] = [
      {
        id: 'glenohumeral-joint',
        name: 'Shoulder (Glenohumeral Joint)',
        jointType: 'Ball-and-socket synovial',
        classification: 'Multiaxial',
        region: 'shoulders',
        anchor: [0.2, 1.4, 0],
        meshPatterns: ['glenohumeral'],
        generalSummary: 'Shoulder joint',
        rangeOfMotion: [{ movement: 'Flexion', degrees: '0-180°' }],
        movements: [],
        liftForm: [],
        clinicalNotes: [],
        reviewStatus: 'ai-checked',
        sources: []
      }
    ];
    const hits = searchAtlas('pectoralis', mockStructures, mockJoints, null);
    expect(hits).toHaveLength(1);
    expect(hits[0].id).toBe('pectoralis-major');

    const jointHits = searchAtlas('shoulder', mockStructures, mockJoints, null);
    expect(jointHits).toHaveLength(1);
    expect(jointHits[0].kind).toBe('joint');
  });

  it('maps every curated muscle without missing meshes, layer mismatches, or regex collisions', () => {
    const muscles = musclesJson as unknown as StructureRecord[];
    const manifest = manifestJson as unknown as ModelManifest;
    const selectable = manifest.nodes.filter((n) => n.layer !== 'attachments');
    const indexed = buildPatternIndex(muscles);

    expect(muscles.length).toBeGreaterThanOrEqual(60);

    for (const { record, regexes } of indexed) {
      const matched = selectable.filter((n) => regexes.some((rx) => rx.test(n.nodeName)));
      expect(matched.length, `Expected >= 1 mesh match for ${record.id}`).toBeGreaterThan(0);
      for (const node of matched) {
        expect(node.layer, `Layer mismatch on ${node.nodeName} for ${record.id}`).toBe(record.layer);
      }
    }

    for (const node of selectable) {
      const hits = indexed.filter(({ regexes }) => regexes.some((rx) => rx.test(node.nodeName)));
      expect(
        hits.length,
        `Collision on mesh "${node.nodeName}": matched by ${hits.map((h) => h.record.id).join(', ')}`
      ).toBeLessThanOrEqual(1);
    }
  });

  it('maps every major joint record cleanly to joint/ligament meshes in manifest.json', () => {
    const joints = jointsJson as unknown as JointRecord[];
    const manifest = manifestJson as unknown as ModelManifest;
    const selectable = manifest.nodes.filter((n) => n.layer !== 'attachments');
    const indexed = buildPatternIndex(joints);

    expect(joints).toHaveLength(7);
    for (const { record, regexes } of indexed) {
      const matched = selectable.filter((n) => regexes.some((rx) => rx.test(n.nodeName)));
      expect(matched.length, `Expected >= 1 joint/ligament mesh for ${record.id}`).toBeGreaterThan(0);
    }
  });

  it('verifies every evidence card has verifiedOpened PubMed citations and valid links', () => {
    const muscleIds = new Set((musclesJson as unknown as StructureRecord[]).map((m) => m.id));
    const exerciseIds = new Set((exercisesJson as Array<{ id: string }>).map((e) => e.id));
    expect(evidenceJson.length).toBeGreaterThanOrEqual(12);
    for (const ev of evidenceJson) {
      expect(ev.citation.verifiedOpened).toBe(true);
      expect(ev.citation.pmid).toMatch(/^\d+$/);
      expect(ev.citation.url).toBe(`https://pubmed.ncbi.nlm.nih.gov/${ev.citation.pmid}/`);
      for (const sid of ev.linkedStructureIds) expect(muscleIds.has(sid)).toBe(true);
      for (const eid of ev.linkedExerciseIds) expect(exerciseIds.has(eid)).toBe(true);
    }
  });

  it('achieves 100% mesh coverage across all layers without structure collisions', () => {
    const muscles = musclesJson as unknown as StructureRecord[];
    const bones = bonesJson as unknown as StructureRecord[];
    const connective = connectiveJson as unknown as StructureRecord[];
    const allStructures = [...muscles, ...bones, ...connective];
    const manifest = manifestJson as unknown as ModelManifest;
    const selectable = manifest.nodes.filter((n) => n.layer !== 'attachments');
    const indexed = buildPatternIndex(allStructures);

    for (const { record, regexes } of indexed) {
      const layerMatched = selectable.filter(
        (n) => n.layer === record.layer && regexes.some((rx) => rx.test(n.nodeName))
      );
      expect(layerMatched.length, `Expected >= 1 mesh in ${record.layer} for ${record.id}`).toBeGreaterThan(0);
    }

    for (const node of selectable) {
      const hits = indexed.filter(({ regexes }) => regexes.some((rx) => rx.test(node.nodeName)));
      expect(hits.length, `Expected exactly 1 structure matching "${node.nodeName}"`).toBe(1);
      expect(hits[0].record.layer).toBe(node.layer);
    }
  });

  it('validates quiz questions and Hindi localization coverage', () => {
    const allStructIds = new Set(
      ([...musclesJson, ...bonesJson, ...connectiveJson] as Array<{ id: string }>).map((s) => s.id)
    );
    expect(quizJson.length).toBeGreaterThanOrEqual(16);
    const tapQuestions = quizJson.filter((q) => q.kind === 'tap-3d');
    const mcqQuestions = quizJson.filter((q) => q.kind === 'mcq');
    expect(tapQuestions.length).toBeGreaterThanOrEqual(5);
    expect(mcqQuestions.length).toBeGreaterThanOrEqual(10);

    for (const q of tapQuestions) {
      expect(allStructIds.has(q.targetStructureId ?? '')).toBe(true);
    }
    for (const q of mcqQuestions) {
      expect(q.options?.length ?? 0).toBeGreaterThanOrEqual(3);
      expect(q.correctIndex ?? -1).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex ?? 99).toBeLessThan(q.options?.length ?? 0);
    }

    expect(Object.keys(hiJson.structures).length).toBeGreaterThanOrEqual(60);
    for (const j of jointsJson as Array<{ id: string }>) {
      expect(Boolean(hiJson.structures[j.id as keyof typeof hiJson.structures])).toBe(true);
    }
    for (const e of exercisesJson as Array<{ id: string }>) {
      expect(Boolean(hiJson.exercises[e.id as keyof typeof hiJson.exercises])).toBe(true);
    }
  });
});
