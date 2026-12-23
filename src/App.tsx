import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  FlaskConical,
  HelpCircle,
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
import { CompareModal } from './components/CompareModal';
import { QuizModal, type QuizTapResult } from './components/QuizModal';
import { getHiUiString, getStructureTitle } from './i18n/localize';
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
import quizData from './data/quiz.json';
import type {
  CameraView,
  EvidenceCardRecord,
  ExerciseRecord,
  JointRecord,
  LayerId,
  ModelManifest,
  QuizQuestion,
  SelectionTarget,
  StructureRecord,
  UserMode
} from './types/anatomy';

function getInitialUrlConfig() {
  if (typeof window === 'undefined') {
    return {
      mode: 'general' as UserMode,
      lang: 'en' as LangCode,
      layers: DEFAULT_LAYERS,
      structureId: null as string | null,
      jointId: null as string | null,
      evidenceId: null as string | null,
      comparePair: null as [string, string] | null
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMode = params.get('m');
  const mode: UserMode =
    rawMode === 'trainer' || rawMode === 'medical' || rawMode === 'general' ? rawMode : 'general';
  const rawLang = params.get('lang');
  const lang: LangCode = rawLang === 'hi' ? 'hi' : 'en';

  const lParam = params.get('l');
  let layers: LayerToggleState = DEFAULT_LAYERS;
  if (lParam !== null) {
    const active = new Set(lParam.split(',').filter(Boolean));
    layers = {
      'muscles-superficial': active.has('muscles-superficial'),
      'muscles-deep': active.has('muscles-deep'),
      bones: active.has('bones'),
      'joints-capsules': active.has('joints-capsules'),
      ligaments: active.has('ligaments'),
      tendons: active.has('tendons'),
      fascia: active.has('fascia'),
      attachments: active.has('attachments'),
      jointPins: active.has('jointPins')
    };
  }

  const cmpParam = params.get('cmp');
  const cmpParts = cmpParam ? cmpParam.split(',').filter(Boolean) : [];
  const comparePair: [string, string] | null =
    cmpParts.length === 2 ? [cmpParts[0], cmpParts[1]] : null;

  return {
    mode,
    lang,
    layers,
    structureId: params.get('s'),
    jointId: params.get('j'),
    evidenceId: params.get('e'),
    comparePair
  };
}

export function App() {
  const viewerRef = useRef<AtlasViewer | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const initialConfig = useMemo(() => getInitialUrlConfig(), []);
  const deepLinkAppliedRef = useRef(false);

  const [manifest, setManifest] = useState<ModelManifest | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadingLayers, setLoadingLayers] = useState<LayerId[]>([]);

  const [mode, setMode] = useState<UserMode>(initialConfig.mode);
  const [lang, setLang] = useState<LangCode>(initialConfig.lang);
  const [layers, setLayers] = useState<LayerToggleState>(initialConfig.layers);
  const [layersOpen, setLayersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(Boolean(initialConfig.evidenceId));
  const [activeEvidenceId, setActiveEvidenceId] = useState<string | null>(initialConfig.evidenceId);
  const [compareOpen, setCompareOpen] = useState(Boolean(initialConfig.comparePair));
  const [comparePair, setComparePair] = useState<[string, string] | null>(initialConfig.comparePair);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizFilter, setQuizFilter] = useState<'all' | UserMode | 'tap-3d' | 'mcq'>('all');
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnsweredCount, setQuizAnsweredCount] = useState(0);
  const [quizSelectedOpt, setQuizSelectedOpt] = useState<number | null>(null);
  const [quizTapResult, setQuizTapResult] = useState<QuizTapResult | null>(null);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [quizHighlightId, setQuizHighlightId] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState('');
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
  const quizQuestions = quizData as QuizQuestion[];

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
      setLayers((prev) => {
        if (structure.layer === 'joints-ligaments') {
          return { ...prev, 'joints-capsules': true, ligaments: true };
        }
        if (structure.layer === 'tendons-fascia') {
          return structure.category === 'fascia'
            ? { ...prev, fascia: true }
            : { ...prev, tendons: true };
        }
        return { ...prev, [structure.layer]: true };
      });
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

  useEffect(() => {
    if (!manifest || deepLinkAppliedRef.current) return;
    deepLinkAppliedRef.current = true;
    if (initialConfig.structureId) {
      const targetStruct = allStructures.find((item) => item.id === initialConfig.structureId);
      if (targetStruct) {
        selectStructureRecord(targetStruct);
      }
    } else if (initialConfig.jointId) {
      const targetJoint = joints.find((item) => item.id === initialConfig.jointId);
      if (targetJoint) {
        selectJointRecord(targetJoint);
      }
    }
  }, [allStructures, initialConfig, joints, manifest, selectJointRecord, selectStructureRecord]);

  const filteredQuiz = useMemo(() => {
    if (quizFilter === 'all') return quizQuestions;
    if (quizFilter === 'tap-3d' || quizFilter === 'mcq') return quizQuestions.filter((q) => q.kind === quizFilter);
    return quizQuestions.filter((q) => q.mode === quizFilter);
  }, [quizFilter, quizQuestions]);

  const currentQuizQuestion = filteredQuiz[quizIndex];

  const handleSelectMesh = useCallback(
    (nodeName: string) => {
      const matchedStruct = findRecordForNode(nodeName, structureIndex);

      if (quizOpen && !quizCompleted && currentQuizQuestion?.kind === 'tap-3d' && !quizTapResult) {
        const tappedId = matchedStruct?.id ?? nodeName;
        const tappedLabel = matchedStruct
          ? getStructureTitle(matchedStruct.id, matchedStruct.name, lang)
          : nodeName;
        const correct = matchedStruct?.id === currentQuizQuestion.targetStructureId;
        setQuizTapResult({
          questionId: currentQuizQuestion.id,
          tappedStructureId: tappedId,
          tappedLabel,
          correct
        });
        setQuizHighlightId(
          correct ? tappedId : currentQuizQuestion.targetStructureId ?? tappedId
        );
        setQuizAnsweredCount((c) => c + 1);
        if (correct) setQuizScore((s) => s + 1);
        return;
      }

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
    [
      currentQuizQuestion,
      jointIndex,
      lang,
      manifest,
      quizCompleted,
      quizOpen,
      quizTapResult,
      selectJointRecord,
      selectStructureRecord,
      structureIndex
    ]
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
    if (!manifest) return [];
    if (quizOpen && quizHighlightId) {
      const qs = allStructures.find((item) => item.id === quizHighlightId);
      if (qs) return findMatchingNodeNames(qs.meshPatterns, manifest, [qs.layer]);
    }
    if (!selection) return [];
    if (selection.kind === 'raw-mesh') return [selection.node.nodeName];
    if (selection.kind === 'joint') {
      return findMatchingNodeNames(selection.joint.meshPatterns, manifest, ['joints-ligaments', 'bones']);
    }
    return findMatchingNodeNames(selection.structure.meshPatterns, manifest, [selection.structure.layer]);
  }, [allStructures, manifest, quizHighlightId, quizOpen, selection]);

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
    const params = new URLSearchParams();
    params.set('m', mode);
    params.set('lang', lang);
    const activeLayers = (Object.keys(layers) as Array<keyof LayerToggleState>).filter((k) => layers[k]);
    params.set('l', activeLayers.join(','));
    if (selection?.kind === 'structure') params.set('s', selection.structure.id);
    else if (selection?.kind === 'joint') params.set('j', selection.joint.id);
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', `?${params.toString()}`);
    void navigator.clipboard?.writeText(url).catch(() => {});
    setShareToast(UI_STRINGS[lang].copied);
    setTimeout(() => setShareToast(''), 2200);
  }, [lang, layers, mode, selection]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement;
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
        setTimeout(() => searchInputRef.current?.focus(), 40);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setCreditsOpen(false);
        setEvidenceOpen(false);
        setCompareOpen(false);
        setQuizOpen(false);
        setQuizHighlightId(null);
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
            className={`nav-pill ${compareOpen ? 'is-active' : ''}`}
            onClick={() => {
              setCompareOpen(true);
              setSearchOpen(false);
              setLayersOpen(false);
            }}
            aria-label={t.compareBtn}
          >
            <ArrowLeftRight size={17} />
            <span>{t.compareBtn}</span>
          </button>

          <button
            type="button"
            className={`nav-pill ${quizOpen ? 'is-active' : ''}`}
            onClick={() => {
              setQuizOpen(true);
              setSearchOpen(false);
              setLayersOpen(false);
            }}
            aria-label={t.quizBtn}
          >
            <HelpCircle size={17} />
            <span>{t.quizBtn}</span>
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
          lang={lang}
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
              autoFocus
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
                <span>
                  {getHiUiString(
                    'noSearchMatch',
                    'No structures found. Try "pectoralis", "clavicle", or "femur".',
                    lang
                  )}
                </span>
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
                  <strong>{getStructureTitle(hit.id, hit.title, lang)}</strong>
                  <span>{hit.subtitle}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <DetailPanel
        selection={quizOpen && currentQuizQuestion?.kind === 'tap-3d' ? null : selection}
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
        onOpenComparePair={(eid) => {
          const second =
            exercises.find((e) => e.id !== eid && e.primaryMuscleIds[0] === exercises.find((x) => x.id === eid)?.primaryMuscleIds[0])?.id ??
            'dumbbell-chest-fly';
          setComparePair([eid, second]);
          setCompareOpen(true);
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

      {shareToast && (
        <div className="loading-toast share-toast panel-glass" role="status">
          <span>{shareToast}</span>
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
        lang={lang}
        evidence={evidence}
        structures={allStructures}
        activeEvidenceId={activeEvidenceId}
        onClose={() => setEvidenceOpen(false)}
        onSelectStructureById={handleSelectStructureId}
      />

      <CompareModal
        open={compareOpen}
        lang={lang}
        exercises={exercises}
        structures={allStructures}
        joints={joints}
        evidence={evidence}
        initialPair={comparePair}
        onClose={() => setCompareOpen(false)}
        onSelectStructureById={handleSelectStructureId}
        onSelectJointById={handleSelectJointId}
        onOpenEvidenceId={(cid) => {
          setActiveEvidenceId(cid);
          setEvidenceOpen(true);
        }}
      />

      <QuizModal
        open={quizOpen}
        lang={lang}
        questions={quizQuestions}
        structures={allStructures}
        activeIndex={quizIndex}
        filter={quizFilter}
        score={quizScore}
        answeredCount={quizAnsweredCount}
        selectedOption={quizSelectedOpt}
        tapResult={quizTapResult}
        completed={quizCompleted}
        onChangeFilter={(f) => {
          setQuizFilter(f);
          setQuizIndex(0);
          setQuizScore(0);
          setQuizAnsweredCount(0);
          setQuizSelectedOpt(null);
          setQuizTapResult(null);
          setQuizCompleted(false);
          setQuizHighlightId(null);
        }}
        onAnswerMcq={(idx) => {
          if (quizSelectedOpt !== null || !currentQuizQuestion) return;
          setQuizSelectedOpt(idx);
          setQuizAnsweredCount((c) => c + 1);
          if (idx === currentQuizQuestion.correctIndex) setQuizScore((s) => s + 1);
        }}
        onNext={() => {
          setQuizSelectedOpt(null);
          setQuizTapResult(null);
          setQuizHighlightId(null);
          if (quizIndex + 1 >= filteredQuiz.length) {
            setQuizCompleted(true);
          } else {
            setQuizIndex((i) => i + 1);
          }
        }}
        onRestart={() => {
          setQuizIndex(0);
          setQuizScore(0);
          setQuizAnsweredCount(0);
          setQuizSelectedOpt(null);
          setQuizTapResult(null);
          setQuizCompleted(false);
          setQuizHighlightId(null);
        }}
        onHintFrame={(targetId) => {
          const st = allStructures.find((x) => x.id === targetId);
          if (!st || !manifest) return;
          setLayers((prev) => {
            if (st.layer === 'tendons-fascia') {
              return st.category === 'fascia' ? { ...prev, fascia: true } : { ...prev, tendons: true };
            }
            if (st.layer === 'joints-ligaments') {
              return { ...prev, 'joints-capsules': true, ligaments: true };
            }
            return { ...prev, [st.layer]: true, fascia: false };
          });
          const nodes = findMatchingNodeNames(st.meshPatterns, manifest, [st.layer]);
          if (nodes.length > 0) viewerRef.current?.frameNodes(nodes, false);
        }}
        onInspectTarget={(targetId) => {
          setQuizOpen(false);
          setQuizHighlightId(null);
          handleSelectStructureId(targetId);
        }}
        onClose={() => {
          setQuizOpen(false);
          setQuizHighlightId(null);
        }}
      />
    </div>
  );
}
