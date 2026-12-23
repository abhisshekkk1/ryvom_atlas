export type UserMode = 'general' | 'trainer' | 'medical';

export type LayerId =
  | 'muscles-superficial'
  | 'muscles-deep'
  | 'bones'
  | 'joints-ligaments'
  | 'tendons-fascia'
  | 'attachments';

export type SubLayerId =
  | 'muscles-superficial'
  | 'muscles-deep'
  | 'bones'
  | 'capsules'
  | 'ligaments'
  | 'cartilage-discs'
  | 'tendons'
  | 'bursae'
  | 'fascia'
  | 'origin'
  | 'insertion';

export type RegionId =
  | 'chest'
  | 'shoulders'
  | 'back'
  | 'arms'
  | 'forearms'
  | 'core'
  | 'hips-glutes'
  | 'thigh'
  | 'lower-leg'
  | 'head-neck'
  | 'spine-thorax'
  | 'pelvis'
  | 'hand-foot';

export interface SourceRef {
  title: string;
  publisher: string;
  url: string;
  accessed: string;
}

export interface StructureRecord {
  id: string;
  name: string;
  latinName?: string;
  aliases?: string[];
  category: 'muscle' | 'bone' | 'ligament' | 'tendon' | 'fascia' | 'cartilage';
  layer: Exclude<LayerId, 'attachments'>;
  region: RegionId;
  meshPatterns: string[];
  attachmentPatterns?: string[];
  originAttachmentPatterns?: string[];
  insertionAttachmentPatterns?: string[];
  relatedJointIds?: string[];
  relatedExerciseIds?: string[];
  relatedEvidenceIds?: string[];
  coverageLevel?: 'full' | 'group-overview';
  reviewStatus: 'ai-checked' | 'expert-reviewed' | 'needs_review';
  reviewNote?: string;
  sources: SourceRef[];
  general: {
    summary: string;
    whatItDoes: string;
    bestExercises: string[];
    commonMistakes: string[];
  };
  trainer: {
    sets: string;
    reps: string;
    frequency: string;
    formCues: string[];
    regressions: string[];
    progressions: string[];
    alternatives: string[];
    programmingNote?: string;
  };
  medical: {
    origin: string[];
    insertion: string[];
    nerveSupply: string;
    bloodSupply: string;
    actions: string[];
    jointTypeContext?: string;
    rangeOfMotionContext?: string;
    clinicalNotes: string[];
  };
}

export interface JointMovement {
  name: string;
  plane: string;
  primaryMuscles: Array<{ name: string; structureId: string }>;
  secondaryMuscles: string[];
}

export interface JointLiftForm {
  liftName: string;
  exerciseId: string;
  jointPositionCues: string[];
  commonFaults: string[];
}

export interface JointRecord {
  id: string;
  name: string;
  latinName?: string;
  jointType: string;
  classification: string;
  region: string;
  anchor: [number, number, number];
  bones?: string[];
  keyLigaments?: string[];
  meshPatterns: string[];
  generalSummary: string;
  rangeOfMotion: Array<{ movement: string; degrees: string }>;
  movements: JointMovement[];
  liftForm: JointLiftForm[];
  clinicalNotes: string[];
  relatedEvidenceIds?: string[];
  reviewStatus: 'ai-checked' | 'expert-reviewed' | 'needs_review';
  sources: SourceRef[];
}

export interface ExerciseRecord {
  id: string;
  name: string;
  pattern: string;
  equipment: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  primaryMuscleIds: string[];
  secondaryMuscleIds: string[];
  jointIds: string[];
  generalSummary: string;
  cues: string[];
  commonMistakes: string[];
  regressions: string[];
  progressions: string[];
  alternatives: string[];
  programming: {
    sets: string;
    reps: string;
    frequency: string;
    tempoOrRpe: string;
  };
  evidenceIds?: string[];
  reviewStatus: 'ai-checked' | 'expert-reviewed' | 'needs_review';
}

export interface EvidenceCardRecord {
  id: string;
  topic: string;
  question: string;
  shortAnswer: string;
  evidenceStrength: 'Strong' | 'Moderate' | 'Emerging' | 'Mixed';
  studyType: string;
  whoWasStudied: string;
  limits: string;
  citation: {
    title: string;
    authors: string;
    journal: string;
    year: number;
    doi?: string;
    pmid?: string;
    url: string;
    verifiedOpened: boolean;
  };
  linkedStructureIds: string[];
  linkedExerciseIds: string[];
  reviewStatus: 'ai-checked' | 'expert-reviewed' | 'needs_review';
}

export interface QuizQuestion {
  id: string;
  mode: UserMode;
  region: string;
  kind: 'tap-3d' | 'mcq';
  prompt: string;
  targetStructureId?: string;
  options?: string[];
  correctIndex?: number;
  explanation: string;
}

export interface ManifestNode {
  nodeName: string;
  layer: LayerId;
  subLayer: SubLayerId;
  region: RegionId;
  side: 'left' | 'right' | 'midline';
  tris: number;
  bounds: [[number, number, number], [number, number, number]];
  center: [number, number, number];
}

export interface ModelManifest {
  version: string;
  license: string;
  generatedAt: string;
  totalBytes: number;
  totalTriangles: number;
  totalMeshes: number;
  layers: Record<
    LayerId,
    {
      id: LayerId;
      url: string;
      bytes: number;
      meshCount: number;
      triangles: number;
    }
  >;
  nodes: ManifestNode[];
}

export type CameraView = 'three-quarter' | 'front' | 'back' | 'side';

export type SelectionTarget =
  | { kind: 'structure'; structure: StructureRecord; clickedNodeName?: string }
  | { kind: 'joint'; joint: JointRecord; clickedNodeName?: string }
  | { kind: 'raw-mesh'; node: ManifestNode };
