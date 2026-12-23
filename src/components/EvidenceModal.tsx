import { useMemo, useState } from 'react';
import { ExternalLink, FlaskConical, X } from 'lucide-react';
import { getHiUiString, getStrengthLabel, getStructureTitle } from '../i18n/localize';
import type { LangCode } from '../i18n/strings';
import type { EvidenceCardRecord, StructureRecord } from '../types/anatomy';

interface Props {
  open: boolean;
  lang: LangCode;
  evidence: EvidenceCardRecord[];
  structures: StructureRecord[];
  activeEvidenceId: string | null;
  onClose: () => void;
  onSelectStructureById: (id: string) => void;
}

export function EvidenceModal({
  open,
  lang,
  evidence,
  structures,
  activeEvidenceId,
  onClose,
  onSelectStructureById
}: Props) {
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const structureMap = useMemo(() => new Map(structures.map((s) => [s.id, s])), [structures]);

  const topics = useMemo(
    () => ['All', ...Array.from(new Set(evidence.map((e) => e.topic)))],
    [evidence]
  );

  const visibleCards = useMemo(() => {
    if (activeEvidenceId) {
      const exact = evidence.find((e) => e.id === activeEvidenceId);
      if (exact) return [exact, ...evidence.filter((e) => e.id !== activeEvidenceId)];
    }
    return topicFilter === 'All'
      ? evidence
      : evidence.filter((e) => e.topic === topicFilter);
  }, [activeEvidenceId, evidence, topicFilter]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="evidence-title">
      <div className="modal-card panel-glass">
        <div className="modal-header">
          <div>
            <span className="eyebrow">PEER-REVIEWED TRAINING SCIENCE</span>
            <h2 id="evidence-title">{getHiUiString('evidenceTitle', 'Evidence Cards', lang)}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close evidence cards">
            <X size={20} />
          </button>
        </div>

        <div className="filter-pills" role="group" aria-label="Filter evidence by topic">
          {topics.map((tp) => (
            <button
              key={tp}
              type="button"
              className={`preset-chip ${topicFilter === tp ? 'is-selected' : ''}`}
              onClick={() => setTopicFilter(tp)}
            >
              {tp}
            </button>
          ))}
        </div>

        <div className="modal-body">
          {visibleCards.length === 0 ? (
            <p className="note-text">No evidence cards added yet.</p>
          ) : (
            visibleCards.map((card) => (
              <article
                key={card.id}
                className={`evidence-card ${activeEvidenceId === card.id ? 'is-highlighted' : ''}`}
              >
                <div className="evidence-top">
                  <span className="evidence-topic">
                    <FlaskConical size={13} /> {card.topic} · {card.studyType}
                  </span>
                  <span className={`strength-badge is-${card.evidenceStrength.toLowerCase()}`}>
                    {getStrengthLabel(card.evidenceStrength, lang)}
                  </span>
                </div>

                <h3>{card.question}</h3>
                <p className="lead-copy">{card.shortAnswer}</p>

                <div className="evidence-meta">
                  <div>
                    <strong>{getHiUiString('whoStudied', 'Who was studied:', lang)}</strong> {card.whoWasStudied}
                  </div>
                  <div>
                    <strong>{getHiUiString('limits', 'Limits:', lang)}</strong> {card.limits}
                  </div>
                </div>

                <div className="evidence-foot">
                  <a href={card.citation.url} target="_blank" rel="noreferrer">
                    {card.citation.authors} ({card.citation.year}) · {card.citation.journal}{' '}
                    <ExternalLink size={12} />
                  </a>
                  {card.linkedStructureIds.length > 0 && (
                    <div className="evidence-links">
                      {card.linkedStructureIds.map((sid) => {
                        const st = structureMap.get(sid);
                        const label = st ? getStructureTitle(st.id, st.name, lang) : sid.replace(/-/g, ' ');
                        return (
                          <button
                            key={sid}
                            type="button"
                            className="mini-link-btn"
                            onClick={() => {
                              onSelectStructureById(sid);
                              onClose();
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
