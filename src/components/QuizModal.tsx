import { useMemo, useState } from 'react';
import { Award, CheckCircle2, Crosshair, RotateCcw, Target, X, XCircle } from 'lucide-react';
import { getHiUiString, getStructureTitle } from '../i18n/localize';
import type { LangCode } from '../i18n/strings';
import type { QuizQuestion, StructureRecord, UserMode } from '../types/anatomy';

export interface QuizTapResult {
  questionId: string;
  tappedStructureId: string;
  tappedLabel: string;
  correct: boolean;
}

interface Props {
  open: boolean;
  lang: LangCode;
  questions: QuizQuestion[];
  structures: StructureRecord[];
  activeIndex: number;
  filter: 'all' | UserMode | 'tap-3d' | 'mcq';
  score: number;
  answeredCount: number;
  selectedOption: number | null;
  tapResult: QuizTapResult | null;
  completed: boolean;
  onChangeFilter: (f: 'all' | UserMode | 'tap-3d' | 'mcq') => void;
  onAnswerMcq: (index: number) => void;
  onNext: () => void;
  onRestart: () => void;
  onHintFrame: (targetStructureId: string) => void;
  onInspectTarget: (targetStructureId: string) => void;
  onClose: () => void;
}

export function QuizModal({
  open,
  lang,
  questions,
  structures,
  activeIndex,
  filter,
  score,
  answeredCount,
  selectedOption,
  tapResult,
  completed,
  onChangeFilter,
  onAnswerMcq,
  onNext,
  onRestart,
  onHintFrame,
  onInspectTarget,
  onClose
}: Props) {
  const [showHintLabel, setShowHintLabel] = useState(false);

  const structureMap = useMemo(() => new Map(structures.map((s) => [s.id, s])), [structures]);

  const filteredQuestions = useMemo(() => {
    if (filter === 'all') return questions;
    if (filter === 'tap-3d' || filter === 'mcq') return questions.filter((q) => q.kind === filter);
    return questions.filter((q) => q.mode === filter);
  }, [filter, questions]);

  if (!open) return null;

  const current = filteredQuestions[activeIndex];
  const filterChips: Array<{ id: 'all' | UserMode | 'tap-3d' | 'mcq'; label: string }> = [
    { id: 'all', label: getHiUiString('quizAll', 'All', lang) },
    { id: 'tap-3d', label: '3D Tap' },
    { id: 'mcq', label: 'Multiple Choice' },
    { id: 'general', label: 'General' },
    { id: 'trainer', label: 'Trainer' },
    { id: 'medical', label: 'Medical' }
  ];

  // Interactive 3D Tap HUD renders non-blocking over the canvas so the user can orbit and tap directly
  if (!completed && current?.kind === 'tap-3d') {
    const targetStruct = current.targetStructureId
      ? structureMap.get(current.targetStructureId)
      : undefined;
    const isAnswered = Boolean(tapResult && tapResult.questionId === current.id);

    return (
      <section className="quiz-tap-hud panel-glass" role="dialog" aria-label={getHiUiString('quizTitle', 'Anatomy Quiz', lang)}>
        <div className="quiz-hud-top">
          <div className="quiz-hud-badges">
            <span className="status-pill is-ai">
              <Crosshair size={12} /> 3D Tap · {current.mode.toUpperCase()}
            </span>
            <span className="status-pill is-neutral">
              Q {activeIndex + 1}/{filteredQuestions.length} · {getHiUiString('quizScore', 'Score', lang)}: {score}/{answeredCount}
            </span>
          </div>

          <div className="quiz-hud-actions">
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close quiz">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="filter-pills" role="group" aria-label="Filter quiz mode">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`preset-chip ${filter === chip.id ? 'is-selected' : ''}`}
              onClick={() => {
                setShowHintLabel(false);
                onChangeFilter(chip.id);
              }}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <p className="quiz-hud-prompt">{current.prompt}</p>

        {!isAnswered ? (
          <div className="quiz-hud-wait">
            <span className="note-text">
              <Target size={14} /> {getHiUiString('quizTapHint', 'Rotate the 3D body and tap the matching structure directly.', lang)}
            </span>
            {current.targetStructureId && (
              <button
                type="button"
                className="preset-chip"
                onClick={() => {
                  setShowHintLabel(true);
                  onHintFrame(current.targetStructureId!);
                }}
              >
                {showHintLabel && targetStruct
                  ? `Layer ready (${targetStruct.region})`
                  : 'Prepare layer & center camera'}
              </button>
            )}
          </div>
        ) : (
          <div className={`quiz-feedback ${tapResult?.correct ? 'is-good' : 'is-bad'}`}>
            <div className="quiz-feedback-head">
              {tapResult?.correct ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
              <strong>
                {tapResult?.correct
                  ? `${getHiUiString('quizCorrect', 'Correct!', lang)} (${tapResult.tappedLabel})`
                  : `Selected ${tapResult?.tappedLabel}. Target: ${
                      targetStruct ? getStructureTitle(targetStruct.id, targetStruct.name, lang) : current.targetStructureId
                    }`}
              </strong>
            </div>
            <p>{current.explanation}</p>
            <div className="quiz-hud-actions">
              {current.targetStructureId && (
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => onInspectTarget(current.targetStructureId!)}
                >
                  Open Full Detail
                </button>
              )}
              <button
                type="button"
                className="cam-btn is-active"
                onClick={() => {
                  setShowHintLabel(false);
                  onNext();
                }}
              >
                {activeIndex + 1 >= filteredQuestions.length
                  ? 'Finish Quiz'
                  : getHiUiString('quizNext', 'Next Question →', lang)}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="quiz-title">
      <div className="modal-card panel-glass">
        <div className="modal-header">
          <div>
            <span className="eyebrow">ACTIVE RECALL · GENERAL, TRAINER &amp; MEDICAL</span>
            <h2 id="quiz-title">{getHiUiString('quizTitle', '3D Anatomy & Training Quiz', lang)}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close quiz">
            <X size={20} />
          </button>
        </div>

        <div className="filter-pills" role="group" aria-label="Filter quiz mode">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className={`preset-chip ${filter === chip.id ? 'is-selected' : ''}`}
              onClick={() => {
                setShowHintLabel(false);
                onChangeFilter(chip.id);
              }}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="modal-body">
          {completed || !current ? (
            <div className="quiz-summary">
              <Award size={36} className="quiz-trophy" />
              <h3>
                Quiz Complete: {score} / {filteredQuestions.length}
              </h3>
              <p className="lead-copy">
                {filteredQuestions.length > 0
                  ? `${Math.round((score / filteredQuestions.length) * 100)}% accuracy across this set. Switch modes or tap 3D challenges to test spatial recall directly on the body.`
                  : 'No questions matched this filter.'}
              </p>
              <button type="button" className="action-chip is-active" onClick={onRestart}>
                <RotateCcw size={15} />
                <span>{getHiUiString('quizRestart', 'Restart Quiz', lang)}</span>
              </button>
            </div>
          ) : (
            <div className="quiz-card">
              <div className="quiz-hud-badges">
                <span className="status-pill is-ai">{current.mode.toUpperCase()}</span>
                <span className="status-pill is-neutral">{current.region}</span>
                <span className="status-pill is-neutral">
                  Q {activeIndex + 1}/{filteredQuestions.length} · {getHiUiString('quizScore', 'Score', lang)}: {score}/{answeredCount}
                </span>
              </div>

              <h3 className="quiz-question-text">{current.prompt}</h3>

              <div className="quiz-options">
                {(current.options ?? []).map((opt, idx) => {
                  const answered = selectedOption !== null;
                  const isCorrectOpt = idx === current.correctIndex;
                  const isPicked = idx === selectedOption;
                  let cls = 'quiz-option';
                  if (answered) {
                    if (isCorrectOpt) cls += ' is-correct';
                    else if (isPicked) cls += ' is-wrong';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={cls}
                      disabled={answered}
                      onClick={() => onAnswerMcq(idx)}
                    >
                      <span className="quiz-opt-letter">{String.fromCharCode(65 + idx)}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div
                  className={`quiz-feedback ${
                    selectedOption === current.correctIndex ? 'is-good' : 'is-bad'
                  }`}
                >
                  <div className="quiz-feedback-head">
                    {selectedOption === current.correctIndex ? (
                      <CheckCircle2 size={18} />
                    ) : (
                      <XCircle size={18} />
                    )}
                    <strong>
                      {selectedOption === current.correctIndex
                        ? getHiUiString('quizCorrect', 'Correct!', lang)
                        : 'Not quite — review the evidence note'}
                    </strong>
                  </div>
                  <p>{current.explanation}</p>
                  <button type="button" className="cam-btn is-active" onClick={onNext}>
                    {activeIndex + 1 >= filteredQuestions.length
                      ? 'See Final Score'
                      : getHiUiString('quizNext', 'Next Question →', lang)}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
