import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronRight, FlaskConical, X } from 'lucide-react';
import { getExerciseTitle, getHiUiString, getStructureTitle } from '../i18n/localize';
import type { LangCode } from '../i18n/strings';
import type {
  EvidenceCardRecord,
  ExerciseRecord,
  JointRecord,
  StructureRecord
} from '../types/anatomy';

interface Props {
  open: boolean;
  lang: LangCode;
  exercises: ExerciseRecord[];
  structures: StructureRecord[];
  joints: JointRecord[];
  evidence: EvidenceCardRecord[];
  initialPair?: [string, string] | null;
  onClose: () => void;
  onSelectStructureById: (id: string) => void;
  onSelectJointById: (id: string) => void;
  onOpenEvidenceId: (id: string) => void;
}

const COMPARE_PRESETS: Array<{ label: string; a: string; b: string }> = [
  { label: 'Bench Press vs DB Fly', a: 'barbell-bench-press', b: 'dumbbell-chest-fly' },
  { label: 'Back Squat vs Hip Thrust', a: 'barbell-back-squat', b: 'barbell-hip-thrust' },
  { label: 'Standing vs Seated Calf Raise', a: 'standing-calf-raise', b: 'seated-calf-raise' },
  { label: 'RDL vs Seated Leg Curl', a: 'romanian-deadlift', b: 'seated-leg-curl' },
  { label: 'OHP vs Lateral Raise', a: 'overhead-barbell-press', b: 'dumbbell-lateral-raise' },
  { label: 'Lat Pulldown vs Supported Row', a: 'lat-pulldown', b: 'chest-supported-row' }
];

export function CompareModal({
  open,
  lang,
  exercises,
  structures,
  joints,
  evidence,
  initialPair,
  onClose,
  onSelectStructureById,
  onSelectJointById,
  onOpenEvidenceId
}: Props) {
  const [exAId, setExAId] = useState(initialPair?.[0] ?? 'barbell-bench-press');
  const [exBId, setExBId] = useState(initialPair?.[1] ?? 'dumbbell-chest-fly');

  useEffect(() => {
    if (initialPair?.[0] && initialPair?.[1]) {
      setExAId(initialPair[0]);
      setExBId(initialPair[1]);
    }
  }, [initialPair]);

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  const structureMap = useMemo(() => new Map(structures.map((s) => [s.id, s])), [structures]);
  const jointMap = useMemo(() => new Map(joints.map((j) => [j.id, j])), [joints]);
  const evidenceMap = useMemo(() => new Map(evidence.map((ev) => [ev.id, ev])), [evidence]);

  const exA = exerciseMap.get(exAId) ?? exercises[0];
  const exB = exerciseMap.get(exBId) ?? exercises[1] ?? exercises[0];

  const { sharedPrimary, relatedEvidence } = useMemo(() => {
    if (!exA || !exB) return { sharedPrimary: [] as string[], relatedEvidence: [] as EvidenceCardRecord[] };
    const setBPrimary = new Set(exB.primaryMuscleIds);
    const shared = exA.primaryMuscleIds.filter((id) => setBPrimary.has(id));
    const evIds = new Set([...(exA.evidenceIds ?? []), ...(exB.evidenceIds ?? [])]);
    const evList = [...evIds].map((id) => evidenceMap.get(id)).filter((x): x is EvidenceCardRecord => Boolean(x));
    return { sharedPrimary: shared, relatedEvidence: evList };
  }, [evidenceMap, exA, exB]);

  if (!open || !exA || !exB) return null;

  const renderExerciseCol = (ex: ExerciseRecord, sideLabel: string) => (
    <div className="compare-col">
      <div className="compare-col-head">
        <span className="eyebrow">{sideLabel}</span>
        <h3>{getExerciseTitle(ex.id, ex.name, lang)}</h3>
        <div className="compare-tags">
          <span className="status-pill is-neutral">{ex.pattern}</span>
          <span className="status-pill is-ai">{ex.equipment}</span>
          <span className="status-pill is-neutral">{ex.difficulty}</span>
        </div>
      </div>

      <p className="note-text">{ex.generalSummary}</p>

      <div className="info-card">
        <h4>Primary Muscles</h4>
        <div className="evidence-links">
          {ex.primaryMuscleIds.map((mid) => {
            const st = structureMap.get(mid);
            const label = st ? getStructureTitle(st.id, st.name, lang) : mid;
            const isShared = sharedPrimary.includes(mid);
            return (
              <button
                key={mid}
                type="button"
                className={`mini-link-btn ${isShared ? 'is-shared' : ''}`}
                onClick={() => {
                  onClose();
                  onSelectStructureById(mid);
                }}
              >
                {label} <ChevronRight size={12} />
              </button>
            );
          })}
        </div>
        {ex.secondaryMuscleIds.length > 0 && (
          <p className="muted-line">
            Secondary:{' '}
            {ex.secondaryMuscleIds
              .map((mid) => {
                const st = structureMap.get(mid);
                return st ? getStructureTitle(st.id, st.name, lang) : mid;
              })
              .join(', ')}
          </p>
        )}
      </div>

      <div className="info-card">
        <h4>Joints Involved</h4>
        <div className="evidence-links">
          {ex.jointIds.map((jid) => {
            const j = jointMap.get(jid);
            const label = j ? getStructureTitle(j.id, j.name, lang) : jid;
            return (
              <button
                key={jid}
                type="button"
                className="mini-link-btn"
                onClick={() => {
                  onClose();
                  onSelectJointById(jid);
                }}
              >
                {label} <ChevronRight size={12} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="metric-grid">
        <div className="metric-box">
          <span>Sets</span>
          <strong>{ex.programming.sets}</strong>
        </div>
        <div className="metric-box">
          <span>Reps</span>
          <strong>{ex.programming.reps}</strong>
        </div>
        <div className="metric-box">
          <span>Frequency</span>
          <strong>{ex.programming.frequency}</strong>
        </div>
      </div>

      <div className="info-card">
        <h4>Key Form Cues</h4>
        <ul className="clean-list">
          {ex.cues.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      </div>

      <div className="info-card is-warn">
        <h4>Common Mistakes</h4>
        <ul className="clean-list">
          {ex.commonMistakes.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ul>
      </div>
    </div>
  );

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="compare-title">
      <div className="modal-card modal-wide panel-glass">
        <div className="modal-header">
          <div>
            <span className="eyebrow">SIDE-BY-SIDE BIOMECHANICS &amp; PROGRAMMING</span>
            <h2 id="compare-title">
              <ArrowLeftRight size={18} /> {getHiUiString('compareTitle', 'Compare Two Exercises', lang)}
            </h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close exercise comparison">
            <X size={20} />
          </button>
        </div>

        <div className="filter-pills" role="group" aria-label={getHiUiString('comparePresets', 'Quick compare presets', lang)}>
          {COMPARE_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`preset-chip ${exAId === p.a && exBId === p.b ? 'is-selected' : ''}`}
              onClick={() => {
                setExAId(p.a);
                setExBId(p.b);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="compare-selectors">
          <label className="compare-select-wrap">
            <span>{getHiUiString('compareExerciseA', 'Exercise A', lang)}</span>
            <select
              aria-label={getHiUiString('compareExerciseA', 'Exercise A', lang)}
              value={exA.id}
              onChange={(e) => setExAId(e.target.value)}
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {getExerciseTitle(ex.id, ex.name, lang)} ({ex.pattern})
                </option>
              ))}
            </select>
          </label>

          <label className="compare-select-wrap">
            <span>{getHiUiString('compareExerciseB', 'Exercise B', lang)}</span>
            <select
              aria-label={getHiUiString('compareExerciseB', 'Exercise B', lang)}
              value={exB.id}
              onChange={(e) => setExBId(e.target.value)}
            >
              {exercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {getExerciseTitle(ex.id, ex.name, lang)} ({ex.pattern})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="modal-body">
          <div className="compare-grid">
            {renderExerciseCol(exA, getHiUiString('compareExerciseA', 'Exercise A', lang))}
            {renderExerciseCol(exB, getHiUiString('compareExerciseB', 'Exercise B', lang))}
          </div>

          {relatedEvidence.length > 0 && (
            <div className="info-card">
              <h4>
                <FlaskConical size={14} /> Linked Peer-Reviewed Studies
              </h4>
              <div className="link-btns">
                {relatedEvidence.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className="jump-btn"
                    onClick={() => {
                      onClose();
                      onOpenEvidenceId(ev.id);
                    }}
                  >
                    <span>
                      {ev.question} ({ev.citation.authors}, {ev.citation.year})
                    </span>
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
