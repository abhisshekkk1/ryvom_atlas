import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  FlaskConical,
  Info,
  Languages,
  Layers,
  Pause,
  RotateCcw,
  RotateCw,
  Search,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { SceneCanvas } from './components/SceneCanvas';
import { LayersDrawer } from './components/LayersDrawer';
import { DetailPanel } from './components/DetailPanel';
import { CreditsModal } from './components/CreditsModal';
import { EvidenceModal } from './components/EvidenceModal';
import { UI_STRINGS, type LangCode } from './i18n/strings';
import { AtlasViewer } from './engine/AtlasViewer';
import {
  buildPatternIndex,
  DEFAULT_LAYERS,
  findMatchingNodeNames,
  findRecordForNode,
  searchAtlas,
  type LayerToggleState
} from './utils/structureLookup';
import musclesData from './data/muscles.json';
import bonesData from './data/bones.json';
import connectiveData from './data/connective.json';
import jointsData from './data/joints.json';
import exercisesData from './data/exercises.json';
import evidenceData from './data/evidence.json';
import type {
  CameraView,
  EvidenceCardRecord,
  ExerciseRecord,
  JointRecord,
  LayerId,
  ModelManifest,
  SelectionTarget,
  StructureRecord,
  UserMode
} from './types/anatomy';

export function App() {
  const viewerRef = useRef<AtlasViewer | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [manifest, setManifest] = useState<ModelManifest | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadingLayers, setLoadingLayers] = useState<LayerId[]>([]);

  const [mode, setMode] = useState<UserMode>('general');
  const [lang, setLang] = useState<LangCode>('en');
  const [layers, setLayers] = useState<LayerToggleState>(DEFAULT_LAYERS);
  const [layersOpen, setLayersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [activeEvidenceId, setActiveEvidenceId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const [selection, setSelection] = useState<SelectionTarget | null>(null);
  const [isolate, setIsolate] = useState(false);
  const [ghostSkeleton, setGhostSkeleton] = useState(true);
  const [showAttachments, setShowAttachments] = useState(false);
  const [hiddenNodes, setHiddenNodes] = useState<string[]>([]);
  const [explode, setExplode] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [view, setView] = useState<CameraView>('three-quarter');
  const [resetCounter, setResetCounter] = useState(0);
  const [focusCounter, setFocusCounter] = useState(0);

  const muscles = musclesData as StructureRecord[];
  const bones = bonesData as StructureRecord[];
  const connective = connectiveData as StructureRecord[];
  const joints = jointsData as JointRecord[];
  const exercises = exercisesData as ExerciseRecord[];
  const evidence = evidenceData as EvidenceCardRecord[];

  const allStructures = useMemo(
    () => [...muscles, ...bones, ...connective],
    [muscles, bones, connective]
  );

  const structureIndex = useMemo(() => buildPatternIndex(allStructures), [allStructures]);
  const jointIndex = useMemo(() => buildPatternIndex(joints), [joints]);

  useEffect(() => {
    const abort = new AbortController();
    fetch('/models/manifest.json', { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw new Error('Could not load anatomy model manifest.');
        return r.json();
      })
      .then((data: ModelManifest) => setManifest(data))
      .catch((err) => {
        if (err.name !== 'AbortError') setLoadError(err.message);
      });
    return () => abort.abort();
  }, []);

  const selectStructureRecord = useCallback(
    (structure: StructureRecord, clickedNodeName?: string) => {
      setSelection({ kind: 'structure', structure, clickedNodeName });
      setLayers((prev) => ({ ...prev, [structure.layer]: true }));
      setSearchOpen(false);
      setLayersOpen(false);
      setFocusCounter((c) => c + 1);
    },
    []
  );

  const selectJointRecord = useCallback((joint: JointRecord, clickedNodeName?: string) => {
    setSelection({ kind: 'joint', joint, clickedNodeName });
    setSearchOpen(false);
    setLayersOpen(false);
    viewerRef.current?.framePoint(joint.anchor);
  }, []);

  const handleSelectMesh = useCallback(
    (nodeName: string) => {
      const matchedStruct = findRecordForNode(nodeName, structureIndex);
      if (matchedStruct) {
        selectStructureRecord(matchedStruct, nodeName);
        return;
      }
      const matchedJoint = findRecordForNode(nodeName, jointIndex);
      if (matchedJoint) {
        selectJointRecord(matchedJoint, nodeName);
        return;
      }
      const mNode = manifest?.nodes.find((n) => n.nodeName === nodeName);
      if (mNode) {
        setSelection({ kind: 'raw-mesh', node: mNode });
        setSearchOpen(false);
        setLayersOpen(false);
        setFocusCounter((c) => c + 1);
      }
    },
    [jointIndex, manifest, selectJointRecord, selectStructureRecord, structureIndex]
  );

  const handleSelectJointId = useCallback(
    (jointId: string) => {
      const j = joints.find((item) => item.id === jointId);
      if (j) selectJointRecord(j);
    },
    [joints, selectJointRecord]
  );

  const handleSelectStructureId = useCallback(
    (structureId: string) => {
      const s = allStructures.find((item) => item.id === structureId);
      if (s) selectStructureRecord(s);
    },
    [allStructures, selectStructureRecord]
  );

  const selectedNodes = useMemo(() => {
    if (!selection || !manifest) return [];
    if (selection.kind === 'raw-mesh') return [selection.node.nodeName];
    if (selection.kind === 'joint') {
      return findMatchingNodeNames(selection.joint.meshPatterns, manifest, ['joints-ligaments', 'bones']);
    }
    return findMatchingNodeNames(selection.structure.meshPatterns, manifest, [selection.structure.layer]);
  }, [manifest, selection]);

  const { highlightedOriginAttachments, highlightedInsertionAttachments } = useMemo(() => {
    if (!showAttachments || !manifest || selection?.kind !== 'structure') {
      return { highlightedOriginAttachments: [] as string[], highlightedInsertionAttachments: [] as string[] };
    }
    const origPats = selection.structure.originAttachmentPatterns ?? [];
    const insPats = selection.structure.insertionAttachmentPatterns ?? [];
    const legacyPats = selection.structure.attachmentPatterns ?? [];

    const orig = origPats.length > 0 ? findMatchingNodeNames(origPats, manifest, ['attachments']) : [];
    const ins = insPats.length > 0 ? findMatchingNodeNames(insPats, manifest, ['attachments']) : [];
    if (orig.length === 0 && ins.length === 0 && legacyPats.length > 0) {
      const legacy = findMatchingNodeNames(legacyPats, manifest, ['attachments']);
      return {
        highlightedOriginAttachments: legacy.filter((n) => /\.[o][0-9]*[rl]?$/i.test(n)),
        highlightedInsertionAttachments: legacy.filter((n) => /\.[e][0-9]*[rl]?$/i.test(n))
      };
    }
    return { highlightedOriginAttachments: orig, highlightedInsertionAttachments: ins };
  }, [manifest, selection, showAttachments]);

  const handleReset = useCallback(() => {
    setSelection(null);
    setIsolate(false);
    setHiddenNodes([]);
    setExplode(0);
    setAutoRotate(false);
    setShowAttachments(false);
    setLayers(DEFAULT_LAYERS);
    setView('three-quarter');
    setResetCounter((c) => c + 1);
  }, []);

  // URL deep linking (Phase 1 foundation, expanded in Phase 7)
  const handleCopyShareLink = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('m', mode);
    params.set('lang', lang);
    if (selection?.kind === 'structure') params.set('s', selection.structure.id);
    else if (selection?.kind === 'joint') params.set('j', selection.joint.id);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
  }, [lang, mode, selection]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 20);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setCreditsOpen(false);
        setEvidenceOpen(false);
        setLayersOpen(false);
      } else if (!inInput && e.key.toLowerCase() === 'r') {
        handleReset();
      } else if (!inInput && e.key === 'ArrowLeft') {
        viewerRef.current?.nudgeOrbit(-0.18, 0);
      } else if (!inInput && e.key === 'ArrowRight') {
        viewerRef.current?.nudgeOrbit(0.18, 0);
      } else if (!inInput && e.key === 'ArrowUp') {
        viewerRef.current?.nudgeOrbit(0, -0.14);
      } else if (!inInput && e.key === 'ArrowDown') {
        viewerRef.current?.nudgeOrbit(0, 0.14);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleReset]);

  const searchHits = useMemo(
    () => searchAtlas(query, allStructures, joints, manifest, 36),
    [allStructures, joints, manifest, query]
  );

  const t = UI_STRINGS[lang];

  return (
    <div className="app-shell">
      {manifest && (
        <SceneCanvas
          manifest={manifest}
          joints={joints}
          viewerRef={viewerRef}
          state={{
            layers,
            selectedNodes,
            highlightedOriginAttachments,
            highlightedInsertionAttachments,
            hiddenNodes,
            isolate,
            ghostSkeleton,
            explode,
            autoRotate,
            view,
            resetCounter,
            focusCounter,
            inspectorOpen: Boolean(selection)
          }}
          onSelectMesh={handleSelectMesh}
          onSelectJoint={handleSelectJointId}
          onLoadingChange={setLoadingLayers}
          onError={setLoadError}
        />
      )}

      <header className="top-bar">
        <div className="brand-card panel-glass">
          <div className="brand-row">
            <h1>{t.brandTitle}</h1>
            <span className="brand-tag">3D</span>
          </div>
          <span className="disclaimer-inline">{t.disclaimer}</span>
        </div>

        <nav className="top-controls" aria-label="Primary controls">
          <button
            type="button"
            className={`nav-pill mobile-only ${layersOpen ? 'is-active' : ''}`}
            onClick={() => {
              setLayersOpen((v) => !v);
              setSearchOpen(false);
            }}
            aria-label={t.layersBtn}
          >
            <Layers size={17} />
            <span>{t.layersBtn}</span>
          </button>

          <button
            type="button"
            className={`nav-pill ${searchOpen ? 'is-active' : ''}`}
            onClick={() => {
              setSearchOpen((v) => !v);
              setLayersOpen(false);
              setTimeout(() => searchInputRef.current?.focus(), 20);
            }}
            aria-label="Search anatomy"
          >
            <Search size={17} />
            <span>Search</span>
            <kbd>/</kbd>
          </button>

          <button
            type="button"
            className={`nav-pill ${evidenceOpen ? 'is-active' : ''}`}
            onClick={() => {
              setActiveEvidenceId(null);
              setEvidenceOpen(true);
            }}
            aria-label={t.evidenceBtn}
          >
            <FlaskConical size={17} />
            <span>{t.evidenceBtn}</span>
          </button>

          <button
            type="button"
            className={`nav-pill ${lang === 'hi' ? 'is-active' : ''}`}
            onClick={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))}
            aria-label="Switch language between English and Hindi"
          >
            <Languages size={17} />
            <span>{lang === 'en' ? 'EN / हिं' : 'हिं / EN'}</span>
          </button>

          <button
            type="button"
            className="nav-pill"
            onClick={() => setCreditsOpen(true)}
            aria-label={t.creditsBtn}
          >
            <Info size={17} />
            <span>Credits</span>
          </button>
        </nav>
      </header>

      {manifest && (
        <LayersDrawer
          open={layersOpen}
          layers={layers}
          explode={explode}
          hiddenCount={hiddenNodes.length}
          loadingLayers={loadingLayers}
          manifest={manifest}
          onClose={() => setLayersOpen(false)}
          onToggleLayer={(key) =>
            setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
          }
          onSetPreset={(preset) => setLayers(preset)}
          onSetExplode={setExplode}
          onUnhideAll={() => setHiddenNodes([])}
        />
      )}

      {searchOpen && (
        <div className="search-popover panel-glass" role="search">
          <div className="search-input-wrap">
            <Search size={16} />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
          </div>
          <div className="search-results">
            {searchHits.length === 0 ? (
              <div className="search-hit">
                <span>No structures found. Try &ldquo;pectoralis&rdquo;, &ldquo;clavicle&rdquo;, or &ldquo;femur&rdquo;.</span>
              </div>
            ) : (
              searchHits.map((hit) => (
                <button
                  key={`${hit.kind}-${hit.id}`}
                  type="button"
                  className="search-hit"
                  onClick={() => {
                    if (hit.kind === 'structure') handleSelectStructureId(hit.id);
                    else if (hit.kind === 'joint') handleSelectJointId(hit.id);
                    else if (hit.nodeName && hit.layer) {
                      setLayers((prev) => ({ ...prev, [hit.layer!]: true }));
                      handleSelectMesh(hit.nodeName);
                    }
                  }}
                >
                  <strong>{hit.title}</strong>
                  <span>{hit.subtitle}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <DetailPanel
        selection={selection}
        mode={mode}
        lang={lang}
        isolate={isolate}
        ghostSkeleton={ghostSkeleton}
        showAttachments={showAttachments}
        exercises={exercises}
        joints={joints}
        evidence={evidence}
        onSetMode={setMode}
        onToggleIsolate={() => setIsolate((v) => !v)}
        onToggleGhostSkeleton={() => setGhostSkeleton((v) => !v)}
        onToggleAttachments={() => {
          setShowAttachments((v) => !v);
          setMode('medical');
        }}
        onHideSelected={() => {
          if (selectedNodes.length === 0) return;
          setHiddenNodes((prev) => [...new Set([...prev, ...selectedNodes])]);
          setSelection(null);
          setIsolate(false);
        }}
        onClose={() => {
          setSelection(null);
          setIsolate(false);
        }}
        onSelectStructureById={handleSelectStructureId}
        onSelectJointById={handleSelectJointId}
        onOpenEvidenceId={(cid) => {
          setActiveEvidenceId(cid);
          setEvidenceOpen(true);
        }}
        onCopyShareLink={handleCopyShareLink}
      />

      <div className="camera-bar panel-glass" role="toolbar" aria-label="Camera controls">
        {(['three-quarter', 'front', 'side', 'back'] as CameraView[]).map((v) => (
          <button
            key={v}
            type="button"
            className={`cam-btn ${view === v ? 'is-active' : ''}`}
            aria-label={`${v} camera view`}
            onClick={() => {
              setView(v);
              setAutoRotate(false);
              viewerRef.current?.setCameraPreset(v);
            }}
          >
            <span className="desktop-only">
              {v === 'three-quarter' ? '3/4' : v.charAt(0).toUpperCase() + v.slice(1)}
            </span>
            <span className="mobile-only">
              {v === 'three-quarter' ? '3/4' : v.charAt(0).toUpperCase()}
            </span>
          </button>
        ))}
        <span className="cam-sep" />
        <button
          type="button"
          className="cam-btn"
          onClick={() => viewerRef.current?.zoomBy(0.8)}
          aria-label="Zoom in"
        >
          <ZoomIn size={16} />
        </button>
        <button
          type="button"
          className="cam-btn"
          onClick={() => viewerRef.current?.zoomBy(1.25)}
          aria-label="Zoom out"
        >
          <ZoomOut size={16} />
        </button>
        <button
          type="button"
          className={`cam-btn ${autoRotate ? 'is-active' : ''}`}
          onClick={() => setAutoRotate((r) => !r)}
          aria-label={autoRotate ? 'Pause auto-rotate' : 'Auto-rotate'}
        >
          {autoRotate ? <Pause size={16} /> : <RotateCw size={16} />}
        </button>
        <button type="button" className="cam-btn" onClick={handleReset} aria-label={t.reset}>
          <RotateCcw size={16} />
          <span className="desktop-only">{t.reset}</span>
        </button>
      </div>

      {loadingLayers.length > 0 && (
        <div className="loading-toast panel-glass" role="status">
          <Activity size={15} />
          <span>Loading layer: {loadingLayers.join(', ')}…</span>
        </div>
      )}

      {loadError && (
        <div className="loading-toast panel-glass" role="alert">
          <span>{loadError}</span>
        </div>
      )}

      <CreditsModal
        open={creditsOpen}
        manifest={manifest}
        onClose={() => setCreditsOpen(false)}
      />

      <EvidenceModal
        open={evidenceOpen}
        evidence={evidence}
        activeEvidenceId={activeEvidenceId}
        onClose={() => setEvidenceOpen(false)}
        onSelectStructureById={handleSelectStructureId}
      />
    </div>
  );
}
