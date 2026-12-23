import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const root = process.cwd();
const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

function loadJson(relPath, fallback = []) {
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) return fallback;
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

const structureSchema = loadJson('schemas/structure.schema.json', {});
const jointSchema = loadJson('schemas/joint.schema.json', {});
const evidenceSchema = loadJson('schemas/evidence.schema.json', {});
const exerciseSchema = loadJson('schemas/exercise.schema.json', {});
const quizSchema = loadJson('schemas/quiz.schema.json', {});

const validateStructure = ajv.compile(structureSchema);
const validateJoint = ajv.compile(jointSchema);
const validateEvidence = ajv.compile(evidenceSchema);
const validateExercise = ajv.compile(exerciseSchema);
const validateQuiz = ajv.compile(quizSchema);

const muscles = loadJson('src/data/muscles.json', []);
const bones = loadJson('src/data/bones.json', []);
const connective = loadJson('src/data/connective.json', []);
const joints = loadJson('src/data/joints.json', []);
const exercises = loadJson('src/data/exercises.json', []);
const evidence = loadJson('src/data/evidence.json', []);
const quiz = loadJson('src/data/quiz.json', []);

const errors = [];

function checkArray(name, items, validator) {
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.id)) {
      errors.push(`${name}: duplicate id "${item.id}"`);
    }
    seen.add(item.id);
    if (!validator(item)) {
      errors.push(
        `${name} [${item.id ?? 'unknown'}]: ${ajv.errorsText(validator.errors)}`
      );
    }
  }
}

checkArray('muscles.json', muscles, validateStructure);
checkArray('bones.json', bones, validateStructure);
checkArray('connective.json', connective, validateStructure);
checkArray('joints.json', joints, validateJoint);
checkArray('exercises.json', exercises, validateExercise);
checkArray('evidence.json', evidence, validateEvidence);
checkArray('quiz.json', quiz, validateQuiz);

const allStructures = [...muscles, ...bones, ...connective];
const structureIds = new Set(allStructures.map((s) => s.id));
const jointIds = new Set(joints.map((j) => j.id));
const exerciseIds = new Set(exercises.map((e) => e.id));
const evidenceIds = new Set(evidence.map((c) => c.id));

for (const s of allStructures) {
  for (const jid of s.relatedJointIds ?? []) {
    if (!jointIds.has(jid)) errors.push(`Structure ${s.id} references missing joint "${jid}"`);
  }
  for (const eid of s.relatedExerciseIds ?? []) {
    if (!exerciseIds.has(eid)) errors.push(`Structure ${s.id} references missing exercise "${eid}"`);
  }
  for (const cid of s.relatedEvidenceIds ?? []) {
    if (!evidenceIds.has(cid)) errors.push(`Structure ${s.id} references missing evidence "${cid}"`);
  }
}

for (const j of joints) {
  for (const mv of j.movements) {
    for (const pm of mv.primaryMuscles) {
      if (!structureIds.has(pm.structureId)) {
        errors.push(`Joint ${j.id} movement "${mv.name}" references missing structure "${pm.structureId}"`);
      }
    }
  }
  for (const lf of j.liftForm) {
    if (!exerciseIds.has(lf.exerciseId)) {
      errors.push(`Joint ${j.id} liftForm references missing exercise "${lf.exerciseId}"`);
    }
  }
  for (const cid of j.relatedEvidenceIds ?? []) {
    if (!evidenceIds.has(cid)) errors.push(`Joint ${j.id} references missing evidence "${cid}"`);
  }
}

for (const ex of exercises) {
  for (const mid of [...ex.primaryMuscleIds, ...ex.secondaryMuscleIds]) {
    if (!structureIds.has(mid)) errors.push(`Exercise ${ex.id} references missing muscle "${mid}"`);
  }
  for (const jid of ex.jointIds) {
    if (!jointIds.has(jid)) errors.push(`Exercise ${ex.id} references missing joint "${jid}"`);
  }
  for (const cid of ex.evidenceIds ?? []) {
    if (!evidenceIds.has(cid)) errors.push(`Exercise ${ex.id} references missing evidence "${cid}"`);
  }
}

for (const ev of evidence) {
  if (!ev.citation.verifiedOpened && ev.reviewStatus !== 'needs_review') {
    errors.push(`Evidence ${ev.id} has verifiedOpened=false without reviewStatus=needs_review`);
  }
  for (const sid of ev.linkedStructureIds) {
    if (!structureIds.has(sid)) errors.push(`Evidence ${ev.id} references missing structure "${sid}"`);
  }
  for (const eid of ev.linkedExerciseIds) {
    if (!exerciseIds.has(eid)) errors.push(`Evidence ${ev.id} references missing exercise "${eid}"`);
  }
}

for (const q of quiz) {
  if (q.kind === 'tap-3d') {
    if (!q.targetStructureId || !structureIds.has(q.targetStructureId)) {
      errors.push(`Quiz ${q.id} (tap-3d) missing valid targetStructureId "${q.targetStructureId}"`);
    }
  } else if (q.kind === 'mcq') {
    if (!Array.isArray(q.options) || q.options.length < 2) {
      errors.push(`Quiz ${q.id} (mcq) must define at least 2 options`);
    } else if (typeof q.correctIndex !== 'number' || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      errors.push(`Quiz ${q.id} (mcq) has out-of-range correctIndex "${q.correctIndex}"`);
    }
  }
}

// Compare 3D model manifest against content coverage and update GAPS.md
const manifest = loadJson('public/models/manifest.json', null);
if (manifest) {
  const compilePattern = (pat) => new RegExp(pat, 'i');
  const structurePatterns = allStructures.map((s) => ({
    id: s.id,
    regexes: s.meshPatterns.map(compilePattern)
  }));
  const jointPatterns = joints.map((j) => ({
    id: j.id,
    regexes: j.meshPatterns.map(compilePattern)
  }));

  const targetNodes = manifest.nodes.filter((n) => n.layer !== 'attachments');
  const unmappedByLayer = new Map();
  let coveredCount = 0;

  for (const node of targetNodes) {
    const matchedStructure = structurePatterns.some((sp) =>
      sp.regexes.some((rx) => rx.test(node.nodeName))
    );
    const matchedJoint = jointPatterns.some((jp) =>
      jp.regexes.some((rx) => rx.test(node.nodeName))
    );
    if (matchedStructure || matchedJoint) {
      coveredCount++;
    } else {
      const list = unmappedByLayer.get(node.layer) ?? [];
      list.push(node.nodeName);
      unmappedByLayer.set(node.layer, list);
    }
  }

  const lines = [
    '# Structure Coverage Gaps — Ryvom Atlas',
    '',
    `Auto-generated by \`scripts/validate-content.mjs\` on ${new Date().toISOString().slice(0, 10)}.`,
    '',
    `- **Total selectable anatomy meshes (excluding attachment patches):** ${targetNodes.length}`,
    `- **Mapped to curated JSON records:** ${coveredCount} (${((coveredCount / Math.max(1, targetNodes.length)) * 100).toFixed(1)}%)`,
    `- **Unmapped meshes remaining:** ${targetNodes.length - coveredCount}`,
    '',
    '## Curated Content Counts',
    `- Muscles/Structures: ${allStructures.length} (${muscles.length} muscles, ${bones.length} bones, ${connective.length} connective)`,
    `- Joints: ${joints.length}`,
    `- Exercises: ${exercises.length}`,
    `- Evidence Cards: ${evidence.length}`,
    `- Quiz Items: ${quiz.length}`,
    '',
    '## Unmapped 3D Meshes by Layer (Priority Order)'
  ];

  const order = ['muscles-superficial', 'muscles-deep', 'joints-ligaments', 'bones', 'tendons-fascia'];
  for (const layer of order) {
    const items = unmappedByLayer.get(layer) ?? [];
    const baseNames = [...new Set(items.map((n) => n.replace(/\.[rl]$/i, '')))].sort();
    lines.push(`### \`${layer}\` (${items.length} meshes / ${baseNames.length} distinct base structures)`);
    if (baseNames.length === 0) {
      lines.push('- None — 100% covered!');
    } else {
      for (const b of baseNames.slice(0, 60)) {
        lines.push(`- ${b}`);
      }
      if (baseNames.length > 60) {
        lines.push(`- ...and ${baseNames.length - 60} more`);
      }
    }
    lines.push('');
  }

  fs.writeFileSync(path.join(root, 'GAPS.md'), lines.join('\n') + '\n');
  console.log(
    `Coverage: ${coveredCount}/${targetNodes.length} meshes mapped (${allStructures.length} structures, ${joints.length} joints, ${exercises.length} exercises, ${evidence.length} evidence cards).`
  );
}

if (errors.length > 0) {
  console.error('Content validation failed:\n' + errors.map((e) => '  - ' + e).join('\n'));
  process.exit(1);
}
console.log('All JSON content validated against schemas cleanly.');
