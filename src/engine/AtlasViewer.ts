import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PointerTap } from './PointerTap';
import {
  formatMeshDisplayName,
  requiredGlbForToggle,
  subLayerToToggleKey,
  type LayerToggleState
} from '../utils/structureLookup';
import type {
  CameraView,
  JointRecord,
  LayerId,
  ManifestNode,
  ModelManifest
} from '../types/anatomy';

export interface ViewerCallbacks {
  onSelectMesh: (nodeName: string) => void;
  onSelectJoint: (jointId: string) => void;
  onLoadingChange: (loadingLayers: LayerId[]) => void;
  onError: (msg: string) => void;
  onMetrics?: (metrics: { fps: number; loadedLayers: LayerId[]; drawCalls: number }) => void;
}

export interface ViewerStateInput {
  layers: LayerToggleState;
  selectedNodes: string[];
  highlightedOriginAttachments: string[];
  highlightedInsertionAttachments: string[];
  hiddenNodes: string[];
  isolate: boolean;
  ghostSkeleton: boolean;
  explode: number;
  autoRotate: boolean;
  view: CameraView;
  resetCounter: number;
  focusCounter: number;
  inspectorOpen: boolean;
}

interface MeshMeta {
  nodeName: string;
  layer: LayerId;
  toggleKey: keyof LayerToggleState;
  baseCenter: THREE.Vector3;
  basePosition: THREE.Vector3;
  baseMaterials: THREE.Material | THREE.Material[];
}

export class AtlasViewer {
  private container: HTMLElement;
  private manifest: ModelManifest;
  private joints: JointRecord[];
  private callbacks: ViewerCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget;
  private loader: GLTFLoader;

  private loadedGroups = new Map<LayerId, THREE.Group>();
  private loadingPromises = new Map<LayerId, Promise<void>>();
  private loadingLayers = new Set<LayerId>();
  private nodeMeta = new Map<string, ManifestNode>();
  private meshRegistry = new Map<string, THREE.Mesh[]>();
  private jointPinsGroup = new THREE.Group();
  private jointPinMeshes: THREE.Mesh[] = [];

  private highlightMat: THREE.MeshStandardMaterial;
  private ghostBoneMat: THREE.MeshStandardMaterial;
  private originHighlightMat: THREE.MeshStandardMaterial;
  private insertionHighlightMat: THREE.MeshStandardMaterial;

  private tooltipEl: HTMLDivElement;
  private tap = new PointerTap();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private resizeObserver: ResizeObserver;

  private animFrame = 0;
  private disposed = false;
  private dirty = true;
  private lastView = '';
  private lastReset = -1;
  private lastFocus = -1;
  private lastIsolate = false;
  private currentState: ViewerStateInput | null = null;

  private targetCamPos = new THREE.Vector3();
  private targetControlsTarget = new THREE.Vector3(0, 0.88, 0);
  private animatingCamera = false;

  private frameCount = 0;
  private fpsClock = performance.now();
  private currentFps = 60;

  constructor(
    container: HTMLElement,
    manifest: ModelManifest,
    joints: JointRecord[],
    callbacks: ViewerCallbacks
  ) {
    this.container = container;
    this.manifest = manifest;
    this.joints = joints;
    this.callbacks = callbacks;

    for (const node of manifest.nodes) {
      this.nodeMeta.set(node.nodeName, node);
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    const isMobile = container.clientWidth < 768;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.renderer.setClearColor('#dfe6ee');
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.domElement.setAttribute(
      'aria-label',
      'Interactive 3D human anatomy viewer. Drag to orbit, pinch or scroll to zoom, tap a muscle, bone, or joint pin to inspect.'
    );
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.02,
      50
    );
    this.camera.position.set(isMobile ? 1.24 : 0.95, isMobile ? 1.22 : 1.08, isMobile ? 3.38 : 2.55);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, isMobile ? 0.93 : 0.88, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.minDistance = 0.14;
    this.controls.maxDistance = 6.5;
    this.controls.maxPolarAngle = Math.PI * 0.96;
    this.controls.addEventListener('change', () => {
      this.dirty = true;
    });

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.envRT = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.envRT.texture;
    room.dispose();
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xffffff, 0x64748b, 0.72);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffaf0, 1.55);
    key.position.set(-1.8, 3.4, 2.8);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xdbeafe, 1.15);
    rim.position.set(2.1, 2.0, -2.5);
    this.scene.add(rim);

    // Subtle studio pedestal
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.49, 0.02, 72),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.08 })
    );
    stage.position.y = -0.01;
    this.scene.add(stage);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.426, 72),
      new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    this.scene.add(ring);

    this.highlightMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.52,
      roughness: 0.38,
      metalness: 0.08,
      side: THREE.DoubleSide
    });

    this.ghostBoneMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.72,
      metalness: 0.04,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    this.originHighlightMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide
    });

    this.insertionHighlightMat = new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xf97316,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide
    });

    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);

    this.scene.add(this.jointPinsGroup);
    this.buildJointPins();

    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'viewer-tooltip';
    this.tooltipEl.hidden = true;
    this.tooltipEl.setAttribute('role', 'status');
    container.appendChild(this.tooltipEl);

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    this.handleResize();
    this.startLoop();
  }

  public setJoints(joints: JointRecord[]): void {
    this.joints = joints;
    this.buildJointPins();
    if (this.currentState) this.applyState(this.currentState);
  }

  private buildJointPins(): void {
    while (this.jointPinsGroup.children.length > 0) {
      const child = this.jointPinsGroup.children.pop()!;
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    }
    this.jointPinMeshes = [];

    for (const joint of this.joints) {
      const pinGeo = new THREE.SphereGeometry(0.022, 18, 14);
      const pinMat = new THREE.MeshBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.88,
        depthTest: false
      });
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(joint.anchor[0], joint.anchor[1], joint.anchor[2]);
      pin.renderOrder = 20;
      pin.userData = { jointId: joint.id, jointName: joint.name };

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.026, 0.036, 24),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthTest: false
        })
      );
      halo.renderOrder = 19;
      pin.add(halo);

      this.jointPinsGroup.add(pin);
      this.jointPinMeshes.push(pin);
    }
    this.dirty = true;
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    const onDown = (e: PointerEvent) => {
      this.animatingCamera = false;
      this.tooltipEl.hidden = true;
      this.tap.down(e.pointerId, e.clientX, e.clientY, e.pointerType === 'touch' ? 12 : 6);
    };

    const onMove = (e: PointerEvent) => {
      this.tap.move(e.pointerId, e.clientX, e.clientY);
      if (e.buttons || e.pointerType === 'touch') {
        this.tooltipEl.hidden = true;
        return;
      }
      const hit = this.pickAtClientPos(e.clientX, e.clientY);
      if (!hit) {
        this.tooltipEl.hidden = true;
        dom.style.cursor = 'grab';
        return;
      }
      dom.style.cursor = 'pointer';
      const rect = this.container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this.tooltipEl.textContent = hit.label;
      this.tooltipEl.hidden = false;
      this.tooltipEl.style.left = `${Math.max(8, Math.min(x + 14, rect.width - 240))}px`;
      this.tooltipEl.style.top = `${Math.max(8, Math.min(y + 14, rect.height - 48))}px`;
    };

    const onUp = (e: PointerEvent) => {
      const validTap = this.tap.up(e.pointerId, e.clientX, e.clientY);
      if (!validTap) return;
      const hit = this.pickAtClientPos(e.clientX, e.clientY);
      if (!hit) return;
      this.tooltipEl.hidden = true;
      if (hit.kind === 'joint') {
        this.callbacks.onSelectJoint(hit.jointId);
      } else {
        this.callbacks.onSelectMesh(hit.nodeName);
      }
    };

    const onCancel = (e: PointerEvent) => {
      this.tap.cancel(e.pointerId);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onError('3D graphics context was paused. Please reload to continue.');
    };

    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointercancel', onCancel);
    dom.addEventListener('webglcontextlost', onContextLost);
  }

  private pickAtClientPos(
    clientX: number,
    clientY: number
  ):
    | { kind: 'joint'; jointId: string; label: string }
    | { kind: 'mesh'; nodeName: string; label: string }
    | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // Check joint pins first when visible
    if (this.jointPinsGroup.visible && this.jointPinMeshes.length > 0) {
      const pinHits = this.raycaster.intersectObjects(this.jointPinMeshes, false);
      if (pinHits.length > 0) {
        const obj = pinHits[0].object;
        return {
          kind: 'joint',
          jointId: obj.userData.jointId as string,
          label: `Joint: ${obj.userData.jointName as string}`
        };
      }
    }

    const candidates: THREE.Mesh[] = [];
    for (const [layerId, group] of this.loadedGroups.entries()) {
      if (!group.visible) continue;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.visible) {
          // Do not raycast ghost skeleton bones during isolate unless user explicitly picked bones
          if (layerId === 'bones' && obj.material === this.ghostBoneMat) return;
          candidates.push(obj);
        }
      });
    }

    const hits = this.raycaster.intersectObjects(candidates, false);
    if (hits.length === 0) return null;
    const hitMesh = hits[0].object as THREE.Mesh;
    const meta = hitMesh.userData as MeshMeta;
    const { label, sideLabel } = formatMeshDisplayName(meta.nodeName);
    return {
      kind: 'mesh',
      nodeName: meta.nodeName,
      label: sideLabel ? `${label} (${sideLabel})` : label
    };
  }

  public async ensureLayersLoaded(layers: LayerId[]): Promise<void> {
    const needed = layers.filter((l) => !this.loadedGroups.has(l));
    if (needed.length === 0) return;

    await Promise.all(
      needed.map(async (layerId) => {
        if (this.loadingPromises.has(layerId)) {
          return this.loadingPromises.get(layerId);
        }
        const layerMeta = this.manifest.layers[layerId];
        if (!layerMeta) return;

        this.loadingLayers.add(layerId);
        this.callbacks.onLoadingChange([...this.loadingLayers]);

        const p = (async () => {
          try {
            const gltf = await this.loader.loadAsync(layerMeta.url);
            if (this.disposed) return;

            const group = gltf.scene;
            group.name = layerId;

            group.traverse((obj) => {
              if (!(obj instanceof THREE.Mesh)) return;
              const ownExtra = obj.userData?.nodeName as string | undefined;
              const parentExtra = obj.parent?.userData?.nodeName as string | undefined;
              const nodeName = ownExtra || parentExtra || obj.name.replace(/_\d+$/, '') || obj.parent?.name || '';
              const mNode = this.nodeMeta.get(nodeName);
              const subLayer = mNode?.subLayer ?? (layerId as ManifestNode['subLayer']);
              const toggleKey = subLayerToToggleKey(layerId, subLayer);
              const box = new THREE.Box3().setFromObject(obj);
              const baseCenter = box.getCenter(new THREE.Vector3());

              const meta: MeshMeta = {
                nodeName,
                layer: layerId,
                toggleKey,
                baseCenter,
                basePosition: obj.position.clone(),
                baseMaterials: obj.material
              };
              obj.userData = meta;
              obj.frustumCulled = true;

              const list = this.meshRegistry.get(nodeName) ?? [];
              list.push(obj);
              this.meshRegistry.set(nodeName, list);
            });

            this.loadedGroups.set(layerId, group);
            this.scene.add(group);
            if (this.currentState) {
              this.applyState(this.currentState);
            }
          } catch (err) {
            const msg = err instanceof Error ? err.message : `Failed to load ${layerId}`;
            this.callbacks.onError(`Could not load 3D layer (${layerId}): ${msg}`);
          } finally {
            this.loadingLayers.delete(layerId);
            this.loadingPromises.delete(layerId);
            this.callbacks.onLoadingChange([...this.loadingLayers]);
            this.dirty = true;
          }
        })();

        this.loadingPromises.set(layerId, p);
        return p;
      })
    );
  }

  public applyState(state: ViewerStateInput): void {
    this.currentState = state;

    // Trigger on-demand loading for any newly enabled layer
    const neededLayers = new Set<LayerId>();
    (Object.keys(state.layers) as Array<keyof LayerToggleState>).forEach((key) => {
      if (state.layers[key]) {
        const glb = requiredGlbForToggle(key);
        if (glb) neededLayers.add(glb);
      }
    });
    if (state.isolate && state.ghostSkeleton) {
      neededLayers.add('bones');
    }
    if (
      state.highlightedOriginAttachments.length > 0 ||
      state.highlightedInsertionAttachments.length > 0
    ) {
      neededLayers.add('attachments');
    }
    void this.ensureLayersLoaded([...neededLayers]);

    const selectedSet = new Set(state.selectedNodes);
    const hiddenSet = new Set(state.hiddenNodes);
    const originSet = new Set(state.highlightedOriginAttachments);
    const insertionSet = new Set(state.highlightedInsertionAttachments);
    const attachCount = originSet.size + insertionSet.size;

    this.jointPinsGroup.visible = state.layers.jointPins && !state.isolate;

    for (const [layerId, group] of this.loadedGroups.entries()) {
      const layerHasAnyToggle =
        layerId === 'muscles-superficial'
          ? state.layers['muscles-superficial']
          : layerId === 'muscles-deep'
            ? state.layers['muscles-deep']
            : layerId === 'bones'
              ? state.layers.bones || (state.isolate && state.ghostSkeleton)
              : layerId === 'joints-ligaments'
                ? state.layers['joints-capsules'] || state.layers.ligaments
                : layerId === 'tendons-fascia'
                  ? state.layers.tendons || state.layers.fascia
                  : state.layers.attachments || attachCount > 0;

      group.visible = layerHasAnyToggle || state.isolate;

      group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const meta = obj.userData as MeshMeta;
        if (!meta?.nodeName) return;

        const isSelected = selectedSet.has(meta.nodeName);
        const isOrigin = originSet.has(meta.nodeName);
        const isInsertion = insertionSet.has(meta.nodeName);
        const isAttachHighlighted = isOrigin || isInsertion;
        const isHidden = hiddenSet.has(meta.nodeName);

        let visible = !isHidden && Boolean(state.layers[meta.toggleKey]);
        let useGhostBone = false;

        if (state.isolate) {
          if (isSelected || isAttachHighlighted) {
            visible = !isHidden;
          } else if (meta.layer === 'bones' && state.ghostSkeleton) {
            visible = true;
            useGhostBone = true;
          } else {
            visible = false;
          }
        } else if (meta.layer === 'attachments') {
          visible =
            attachCount > 0
              ? isAttachHighlighted
              : Boolean(state.layers.attachments);
        }

        obj.visible = visible;
        if (!visible) return;

        // Material highlight / ghosting
        if (useGhostBone) {
          obj.material = this.ghostBoneMat;
        } else if (isInsertion) {
          obj.material = this.insertionHighlightMat;
        } else if (isOrigin) {
          obj.material = this.originHighlightMat;
        } else if (isSelected) {
          obj.material = this.highlightMat;
        } else {
          obj.material = meta.baseMaterials;
        }

        // Subtle anatomical layer explosion around centerline (preserving quantized basePosition)
        if (state.explode > 0.001 && !state.isolate) {
          const offsetScale =
            meta.layer === 'muscles-superficial'
              ? 0.42
              : meta.layer === 'tendons-fascia'
                ? 0.55
                : meta.layer === 'muscles-deep'
                  ? 0.22
                  : meta.layer === 'joints-ligaments'
                    ? 0.1
                    : 0;
          const dirX = Math.sign(meta.baseCenter.x) * 0.6;
          const dirZ = meta.baseCenter.z >= 0 ? 0.55 : -0.55;
          obj.position.set(
            meta.basePosition.x + dirX * offsetScale * state.explode,
            meta.basePosition.y,
            meta.basePosition.z + dirZ * offsetScale * state.explode
          );
        } else {
          obj.position.copy(meta.basePosition);
        }
      });
    }

    if (state.view !== this.lastView || state.resetCounter !== this.lastReset) {
      this.camera.clearViewOffset();
      this.setCameraPreset(state.view, state.resetCounter !== this.lastReset);
      this.lastView = state.view;
      this.lastReset = state.resetCounter;
    }

    if (
      (state.focusCounter !== this.lastFocus || state.isolate !== this.lastIsolate) &&
      state.selectedNodes.length > 0
    ) {
      this.frameNodes(state.selectedNodes, state.inspectorOpen);
      this.lastFocus = state.focusCounter;
      this.lastIsolate = state.isolate;
    } else if (!state.inspectorOpen) {
      this.camera.clearViewOffset();
      this.lastIsolate = state.isolate;
    }

    this.controls.autoRotate = state.autoRotate && !state.isolate;
    this.controls.autoRotateSpeed = 0.75;
    this.dirty = true;
  }

  public setCameraPreset(view: CameraView, instant = false): void {
    const mobile = this.container.clientWidth < 768;
    const distance = mobile ? 3.58 : 2.9;
    const dir =
      view === 'front'
        ? new THREE.Vector3(0, 0.04, 1)
        : view === 'back'
          ? new THREE.Vector3(0, 0.04, -1)
          : view === 'side'
            ? new THREE.Vector3(1, 0.04, 0)
            : new THREE.Vector3(0.36, 0.08, 0.92).normalize();

    const target = new THREE.Vector3(0, mobile ? 0.93 : 0.82, 0);
    const pos = target.clone().addScaledVector(dir, distance);

    if (instant) {
      this.controls.target.copy(target);
      this.camera.position.copy(pos);
      this.controls.update();
      this.animatingCamera = false;
    } else {
      this.targetControlsTarget.copy(target);
      this.targetCamPos.copy(pos);
      this.animatingCamera = true;
    }
    this.dirty = true;
  }

  public frameNodes(nodeNames: string[], inspectorOpen = true): void {
    const box = new THREE.Box3();
    for (const name of nodeNames) {
      const m = this.nodeMeta.get(name);
      if (m) {
        box.expandByPoint(new THREE.Vector3(...m.bounds[0]));
        box.expandByPoint(new THREE.Vector3(...m.bounds[1]));
      }
    }
    if (box.isEmpty()) return;

    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    if (inspectorOpen && w < 768) {
      this.camera.setViewOffset(w, h, 0, Math.round(h * 0.25), w, h);
    } else {
      this.camera.clearViewOffset();
    }

    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.12);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const distance = Math.max(0.45, Math.min(3.2, (maxDim / (2 * Math.tan(fovRad / 2))) * (w < 768 ? 2.65 : 2.15)));

    const currentDir = this.camera.position.clone().sub(this.controls.target);
    if (currentDir.lengthSq() < 0.001) currentDir.set(0.3, 0.15, 1);
    currentDir.normalize();

    this.targetControlsTarget.copy(center);
    this.targetCamPos.copy(center).addScaledVector(currentDir, distance);
    this.animatingCamera = true;
    this.dirty = true;
  }

  public framePoint(anchor: [number, number, number]): void {
    const center = new THREE.Vector3(anchor[0], anchor[1], anchor[2]);
    const currentDir = this.camera.position.clone().sub(this.controls.target);
    if (currentDir.lengthSq() < 0.001) currentDir.set(0.3, 0.15, 1);
    currentDir.normalize();
    this.targetControlsTarget.copy(center);
    this.targetCamPos.copy(center).addScaledVector(currentDir, 0.95);
    this.animatingCamera = true;
    this.dirty = true;
  }

  public nudgeOrbit(dTheta: number, dPhi: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const sph = new THREE.Spherical().setFromVector3(offset);
    sph.theta += dTheta;
    sph.phi = THREE.MathUtils.clamp(sph.phi + dPhi, 0.15, Math.PI - 0.15);
    offset.setFromSpherical(sph);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.dirty = true;
  }

  public zoomBy(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const len = THREE.MathUtils.clamp(offset.length() * factor, 0.18, 6.0);
    offset.setLength(len);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.dirty = true;
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const isMobile = w < 768 || h < 600;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.dirty = true;
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      this.animFrame = requestAnimationFrame(tick);

      if (this.animatingCamera) {
        this.camera.position.lerp(this.targetCamPos, 0.14);
        this.controls.target.lerp(this.targetControlsTarget, 0.14);
        if (
          this.camera.position.distanceTo(this.targetCamPos) < 0.005 &&
          this.controls.target.distanceTo(this.targetControlsTarget) < 0.005
        ) {
          this.camera.position.copy(this.targetCamPos);
          this.controls.target.copy(this.targetControlsTarget);
          this.animatingCamera = false;
        }
        this.dirty = true;
      }

      if (this.controls.autoRotate) {
        this.dirty = true;
      }
      this.controls.update();

      // Rotate joint pin halos toward camera
      for (const pin of this.jointPinMeshes) {
        pin.lookAt(this.camera.position);
      }

      if (this.dirty) {
        this.renderer.render(this.scene, this.camera);
        this.dirty = false;
      }

      this.frameCount++;
      const now = performance.now();
      if (now - this.fpsClock >= 1000) {
        this.currentFps = Math.round((this.frameCount * 1000) / (now - this.fpsClock));
        this.frameCount = 0;
        this.fpsClock = now;
        this.callbacks.onMetrics?.({
          fps: this.currentFps,
          loadedLayers: [...this.loadedGroups.keys()],
          drawCalls: this.renderer.info.render.calls
        });
      }
    };
    this.animFrame = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animFrame);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.highlightMat.dispose();
    this.ghostBoneMat.dispose();
    this.originHighlightMat.dispose();
    this.insertionHighlightMat.dispose();
    this.envRT.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.tooltipEl.remove();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
