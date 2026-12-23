import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  cloneDocument,
  dedup,
  flatten,
  meshopt,
  prune,
  quantize,
  simplify,
  weld
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const DEFAULT_SRC =
  'C:\\Users\\abhis\\.gemini\\antigravity\\brain\\6d6cb8cf-0c53-4fe1-b334-6d492199c32f\\scratch\\fbx-test';
const srcDir = process.argv[2] ?? DEFAULT_SRC;
const outDir = path.resolve('public/models');
fs.mkdirSync(outDir, { recursive: true });

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder
  });

const NON_MUSCLE_KW = [
  'bursa',
  'fascia',
  'septum',
  'retinaculum',
  'sheath',
  'aponeurosis',
  'calcaneal tendon',
  'iliotibial tract',
  'linea alba',
  'inguinal ligament',
  'tendon of ',
  'intermediate tendon',
  'tendinous arch',
  'tendinous ring',
  'trochlea of',
  'superficial transverse',
  'tarsus.',
  'articular capsule',
  'iliopectineal arch'
];

const SUPERFICIAL_MUSCLE_KW = [
  'pectoralis major',
  'deltoid',
  'trapezius',
  'latissimus dorsi',
  'rectus abdominis',
  'external abdominal oblique',
  'biceps brachii',
  'triceps brachii',
  'brachioradialis',
  'pronator teres',
  'flexor carpi radialis',
  'flexor carpi ulnaris',
  'palmaris longus',
  'flexor digitorum superficialis',
  'extensor carpi radialis',
  'extensor carpi ulnaris',
  'extensor digitorum',
  'extensor digiti minimi',
  'anconeus',
  'gluteus maximus',
  'gluteus medius',
  'tensor fasciae latae',
  'sartorius',
  'rectus femoris',
  'vastus lateralis',
  'vastus medialis',
  'gracilis',
  'adductor longus',
  'pectineus',
  'biceps femoris',
  'semitendinosus',
  'semimembranosus',
  'gastrocnemius',
  'soleus',
  'tibialis anterior',
  'fibularis longus',
  'fibularis brevis',
  'fibularis tertius',
  'sternocleidomastoid',
  'platysma',
  'frontalis',
  'occipitalis',
  'superficial part of masseter',
  'temporalis muscle',
  'orbicularis',
  'zygomaticus',
  'risorius',
  'depressor anguli oris',
  'depressor labii inferioris',
  'mentalis',
  'nasalis',
  'procerus',
  'levator labii',
  'levator anguli',
  'levator nasolabialis',
  'corrugator supercilii'
];

function isLabelHelper(name) {
  return /\.[jt]$/i.test(name) || /\.[jt]\./i.test(name) || name.endsWith('.i');
}

function isAttachmentPatch(name) {
  return /\.[oe][0-9]*[rl]?$/i.test(name) || /muscle\.[oe]/i.test(name);
}

function classifyMuscleLayer(name) {
  const lower = name.toLowerCase();
  if (NON_MUSCLE_KW.some((k) => lower.includes(k))) {
    return 'tendons-fascia';
  }
  if (SUPERFICIAL_MUSCLE_KW.some((k) => lower.includes(k))) {
    return 'muscles-superficial';
  }
  return 'muscles-deep';
}

function classifySubLayer(layer, name, mats) {
  const lower = name.toLowerCase();
  const matLower = mats.join(' ').toLowerCase();
  if (layer === 'joints-ligaments') {
    if (matLower.includes('capsule') || lower.includes('capsule')) return 'capsules';
    if (matLower.includes('cartilage') || lower.includes('meniscus') || lower.includes('disc') || lower.includes('labrum') || lower.includes('fat pad') || lower.includes('symphysis')) {
      return 'cartilage-discs';
    }
    return 'ligaments';
  }
  if (layer === 'tendons-fascia') {
    if (lower.includes('fascia') || lower.includes('septum') || lower.includes('aponeurosis') || lower.includes('linea alba') || lower.includes('iliopectineal')) {
      return 'fascia';
    }
    if (lower.includes('bursa')) return 'bursae';
    return 'tendons';
  }
  if (layer === 'attachments') {
    return /\.[e][0-9]*[rl]?$/i.test(name) ? 'insertion' : 'origin';
  }
  return layer;
}

function guessRegion(name, center) {
  const l = name.toLowerCase();
  if (l.includes('pectoralis') || l.includes('sternum') || l.includes('manubrium') || l.includes('xiphoid') || l.includes('rib') || l.includes('intercostal') || l.includes('transversus thoracis') || l.includes('serratus anterior')) return 'chest';
  if (l.includes('deltoid') || l.includes('supraspinatus') || l.includes('infraspinatus') || l.includes('teres') || l.includes('subscapularis') || l.includes('clavicle') || l.includes('scapula') || l.includes('glenohumeral') || l.includes('acromioclavicular') || l.includes('sternoclavicular') || l.includes('coraco')) return 'shoulders';
  if (l.includes('trapezius') || l.includes('latissimus') || l.includes('rhomboid') || l.includes('levator scapulae') || l.includes('erector') || l.includes('iliocostalis') || l.includes('longissimus') || l.includes('spinalis') || l.includes('multifidus') || l.includes('rotatores') || l.includes('splenius') || l.includes('semispinalis') || l.includes('thoracolumbar') || l.includes('vertebra') || l.includes('intervertebral') || l.includes('atlas') || l.includes('axis') || l.includes('sacrum') || l.includes('coccyx') || l.includes('serratus posterior')) return 'back';
  if (l.includes('biceps brachii') || l.includes('triceps') || l.includes('brachialis') || l.includes('coracobrachialis') || l.includes('humerus') || l.includes('elbow') || l.includes('anconeus')) return 'arms';
  if (l.includes('brachioradialis') || l.includes('pronator') || l.includes('supinator') || l.includes('carpi') || l.includes('digitorum') && !l.includes('foot') && !l.includes('toe') && !l.includes('hallucis') || l.includes('pollicis') || l.includes('indicis') || l.includes('radius') || l.includes('ulna') || l.includes('radiocarpal') || l.includes('forearm') || l.includes('scaphoid') || l.includes('lunate') || l.includes('metacarpal') || l.includes('hand')) return 'forearms';
  if (l.includes('rectus abdominis') || l.includes('oblique') && l.includes('abdom') || l.includes('transversus abdominis') || l.includes('linea alba') || l.includes('quadratus lumborum') || l.includes('diaphragm') || l.includes('pyramidalis') || l.includes('inguinal')) return 'core';
  if (l.includes('gluteus') || l.includes('piriformis') || l.includes('gemellus') || l.includes('obturator') || l.includes('quadratus femoris') || l.includes('iliacus') || l.includes('psoas') || l.includes('tensor fasciae') || l.includes('iliotibial') || l.includes('hip') || l.includes('iliofemoral') || l.includes('ischiofemoral') || l.includes('pubofemoral') || l.includes('acetabular') || l.includes('pelvi') || l.includes('sacr') || l.includes('pubic')) return 'hips-glutes';
  if (l.includes('rectus femoris') || l.includes('vastus') || l.includes('sartorius') || l.includes('biceps femoris') || l.includes('semitendinosus') || l.includes('semimembranosus') || l.includes('adductor') || l.includes('gracilis') || l.includes('pectineus') || l.includes('femur') || l.includes('patella') || l.includes('knee') || l.includes('cruciate') || l.includes('menisc') || l.includes('poplite') || l.includes('collateral ligament')) return 'thigh';
  if (l.includes('gastrocnemius') || l.includes('soleus') || l.includes('tibialis') || l.includes('fibularis') || l.includes('calcaneal') || l.includes('plantaris') || l.includes('tibia') || l.includes('fibula') || l.includes('ankle') || l.includes('talofibular') || l.includes('calcaneofibular') || l.includes('calcaneus') || l.includes('talus') || l.includes('foot') || l.includes('hallucis') || l.includes('plantar') || l.includes('metatarsal')) return 'lower-leg';
  if (center[1] > 1.44) return 'head-neck';
  if (center[1] > 0.98) return 'spine-thorax';
  return 'lower-leg';
}

function getWorldBoundsAndCenter(node) {
  const mesh = node.getMesh();
  const m = node.getWorldMatrix();
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let tris = 0;
  for (const prim of mesh.listPrimitives()) {
    const idx = prim.getIndices();
    const pos = prim.getAttribute('POSITION');
    tris += idx ? idx.getCount() / 3 : (pos ? pos.getCount() / 3 : 0);
    if (!pos) continue;
    const arr = pos.getArray();
    for (let i = 0; i < arr.length; i += 3) {
      const x = m[0] * arr[i] + m[4] * arr[i + 1] + m[8] * arr[i + 2] + m[12];
      const y = m[1] * arr[i] + m[5] * arr[i + 1] + m[9] * arr[i + 2] + m[13];
      const z = m[2] * arr[i] + m[6] * arr[i + 1] + m[10] * arr[i + 2] + m[14];
      if (x < min[0]) min[0] = x;
      if (y < min[1]) min[1] = y;
      if (z < min[2]) min[2] = z;
      if (x > max[0]) max[0] = x;
      if (y > max[1]) max[1] = y;
      if (z > max[2]) max[2] = z;
    }
  }
  const center = [
    +((min[0] + max[0]) / 2).toFixed(4),
    +((min[1] + max[1]) / 2).toFixed(4),
    +((min[2] + max[2]) / 2).toFixed(4)
  ];
  return {
    bounds: [min.map((v) => +v.toFixed(4)), max.map((v) => +v.toFixed(4))],
    center,
    tris: Math.round(tris)
  };
}

function applyLayerMaterials(doc, layer) {
  const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const mkMat = (name, hex, roughness, metalness = 0.04, opacity = 1) => {
    const r = srgbToLinear(parseInt(hex.slice(1, 3), 16) / 255);
    const g = srgbToLinear(parseInt(hex.slice(3, 5), 16) / 255);
    const b = srgbToLinear(parseInt(hex.slice(5, 7), 16) / 255);
    const mat = doc
      .createMaterial(name)
      .setBaseColorFactor([r, g, b, opacity])
      .setRoughnessFactor(roughness)
      .setMetallicFactor(metalness)
      .setDoubleSided(true);
    if (opacity < 1) mat.setAlphaMode('BLEND');
    return mat;
  };

  const muscleBellMat = mkMat('MuscleBelly', '#982c2c', 0.56, 0.04, 1);
  const deepMuscleMat = mkMat('MuscleDeep', '#7c2026', 0.58, 0.04, 1);
  const tendonMat = mkMat('Tendon', '#e2d9c8', 0.44, 0.04, 1);
  const boneMat = mkMat('Bone', '#d4c9af', 0.62, 0.03, 1);
  const cartilageMat = mkMat('Cartilage', '#72a8b7', 0.36, 0.05, 1);
  const ligamentMat = mkMat('Ligament', '#cbbda0', 0.44, 0.04, 1);
  const capsuleMat = mkMat('ArticularCapsule', '#6c9cb3', 0.4, 0.05, 0.46);
  const bursaMat = mkMat('Bursa', '#60a5fa', 0.32, 0.05, 0.52);
  const fasciaMat = mkMat('Fascia', '#cbd5e1', 0.52, 0.04, 0.42);
  const originMat = mkMat('OriginPatch', '#0284c7', 0.42, 0.08, 0.92);
  const insertionMat = mkMat('InsertionPatch', '#ea580c', 0.42, 0.08, 0.92);

  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const name = node.getName();
    const lower = name.toLowerCase();
    for (const prim of mesh.listPrimitives()) {
      const orig = prim.getMaterial()?.getName()?.toLowerCase() ?? '';
      if (layer === 'muscles-superficial') {
        prim.setMaterial(orig.includes('tendon') ? tendonMat : muscleBellMat);
      } else if (layer === 'muscles-deep') {
        prim.setMaterial(orig.includes('tendon') ? tendonMat : deepMuscleMat);
      } else if (layer === 'bones') {
        prim.setMaterial(orig.includes('cartilage') || lower.includes('cartilage') ? cartilageMat : boneMat);
      } else if (layer === 'joints-ligaments') {
        if (orig.includes('capsule') || lower.includes('capsule')) prim.setMaterial(capsuleMat);
        else if (orig.includes('cartilage') || lower.includes('meniscus') || lower.includes('disc') || lower.includes('labrum') || lower.includes('fat pad')) prim.setMaterial(cartilageMat);
        else prim.setMaterial(ligamentMat);
      } else if (layer === 'tendons-fascia') {
        if (lower.includes('bursa') || orig.includes('bursa')) prim.setMaterial(bursaMat);
        else if (lower.includes('fascia') || lower.includes('septum') || lower.includes('aponeurosis') || lower.includes('linea alba') || lower.includes('iliopectineal')) prim.setMaterial(fasciaMat);
        else prim.setMaterial(tendonMat);
      } else if (layer === 'attachments') {
        prim.setMaterial(/\.[e][0-9]*[rl]?$/i.test(name) ? insertionMat : originMat);
      }
    }
  }
}

async function buildLayer(sourceDoc, layerName, predicate, simplifyOpts) {
  const doc = cloneDocument(sourceDoc);
  const scene = doc.getRoot().listScenes()[0];
  await doc.transform(flatten());

  const keptNodes = [];
  for (const node of [...doc.getRoot().listNodes()]) {
    const mesh = node.getMesh();
    if (!mesh) {
      node.dispose();
      continue;
    }
    const name = node.getName();
    if (!predicate(name)) {
      node.setMesh(null);
      node.dispose();
      continue;
    }
    if (node.getParentNode()) {
      node.detach();
    }
    scene.addChild(node);
    keptNodes.push(node);
  }

  applyLayerMaterials(doc, layerName);

  await doc.transform(
    prune(),
    dedup(),
    weld({ tolerance: 0.0001 }),
    simplify({
      simplifier: MeshoptSimplifier,
      ratio: simplifyOpts.ratio,
      error: simplifyOpts.error,
      lockBorder: false
    })
  );

  // Capture exact world-space bounds and triangle counts BEFORE quantize/meshopt encoding.
  const manifestEntries = [];
  let totalTris = 0;
  for (const node of [...doc.getRoot().listNodes()]) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const mats = [...new Set(mesh.listPrimitives().map((p) => p.getMaterial()?.getName() ?? ''))];
    const { bounds, center, tris } = getWorldBoundsAndCenter(node);
    if (tris === 0) {
      node.setMesh(null);
      node.dispose();
      continue;
    }
    totalTris += tris;
    const name = node.getName();
    node.setExtras({ nodeName: name });
    const side = name.endsWith('.l') || /\.[oe][0-9]*l$/i.test(name) ? 'left' : name.endsWith('.r') || /\.[oe][0-9]*r$/i.test(name) ? 'right' : 'midline';
    manifestEntries.push({
      nodeName: name,
      layer: layerName,
      subLayer: classifySubLayer(layerName, name, mats),
      region: guessRegion(name, center),
      side,
      tris,
      bounds,
      center
    });
  }

  await doc.transform(
    quantize({
      quantizePosition: 14,
      quantizeNormal: 10,
      quantizeTexcoord: 12
    }),
    meshopt({
      encoder: MeshoptEncoder,
      level: 'medium'
    })
  );

  const outPath = path.join(outDir, `${layerName}.glb`);
  await io.write(outPath, doc);
  const bytes = fs.statSync(outPath).size;
  console.log(
    `Built ${layerName}.glb -> ${manifestEntries.length} meshes, ${totalTris.toLocaleString()} tris, ${(bytes / 1e6).toFixed(2)} MB`
  );
  return {
    layerInfo: {
      id: layerName,
      url: `/models/${layerName}.glb`,
      bytes,
      meshCount: manifestEntries.length,
      triangles: totalTris
    },
    entries: manifestEntries
  };
}

console.log(`Reading source GLBs from ${srcDir}...`);
const musDoc = await io.read(path.join(srcDir, 'MuscularSystem100.glb'));
const skelDoc = await io.read(path.join(srcDir, 'SkeletalSystem100.glb'));
const jntDoc = await io.read(path.join(srcDir, 'Joints100.glb'));

const results = [
  await buildLayer(
    musDoc,
    'muscles-superficial',
    (name) => !isLabelHelper(name) && classifyMuscleLayer(name) === 'muscles-superficial',
    { ratio: 0.28, error: 0.0025 }
  ),
  await buildLayer(
    musDoc,
    'muscles-deep',
    (name) => !isLabelHelper(name) && classifyMuscleLayer(name) === 'muscles-deep',
    { ratio: 0.28, error: 0.0025 }
  ),
  await buildLayer(
    skelDoc,
    'bones',
    (name) => !isLabelHelper(name) && !isAttachmentPatch(name) && !name.toLowerCase().includes('muscle.'),
    { ratio: 0.35, error: 0.0025 }
  ),
  await buildLayer(
    jntDoc,
    'joints-ligaments',
    (name) => !isLabelHelper(name),
    { ratio: 0.42, error: 0.0025 }
  ),
  await buildLayer(
    musDoc,
    'tendons-fascia',
    (name) => !isLabelHelper(name) && classifyMuscleLayer(name) === 'tendons-fascia',
    { ratio: 0.25, error: 0.003 }
  ),
  await buildLayer(
    skelDoc,
    'attachments',
    (name) => !isLabelHelper(name) && isAttachmentPatch(name),
    { ratio: 0.25, error: 0.003 }
  )
];

const layers = {};
const nodes = [];
for (const r of results) {
  layers[r.layerInfo.id] = r.layerInfo;
  nodes.push(...r.entries);
}

const totalBytes = Object.values(layers).reduce((s, l) => s + l.bytes, 0);
const totalTris = Object.values(layers).reduce((s, l) => s + l.triangles, 0);

const manifest = {
  version: 'Z-Anatomy 1.0 (derived from BodyParts3D 4.0)',
  license: 'CC BY-SA 4.0',
  generatedAt: new Date().toISOString(),
  totalBytes,
  totalTriangles: totalTris,
  totalMeshes: nodes.length,
  layers,
  nodes
};

fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(
  `TOTAL: ${nodes.length} meshes, ${totalTris.toLocaleString()} tris, ${(totalBytes / 1e6).toFixed(2)} MB across ${Object.keys(layers).length} compressed GLB layers.`
);
