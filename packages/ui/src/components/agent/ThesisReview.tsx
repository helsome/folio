import React, { useEffect, useState } from 'react';
import { useAtom } from 'jotai';
import { ArrowUpRight, BookOpen, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { InvestmentThesis } from '@finagent/core';
import { formatShortDate, toSupportedLocale } from '@finagent/i18n';
import { thesisImpactsAtom } from '../../atoms/thesisAtoms';
import { loadImpacts } from '../../client/thesis';

export interface ThesisReviewDraft {
  symbol: string;
  context: string;
}

interface ThesisReviewProps {
  thesis: InvestmentThesis;
  onDraft: (prompt: string, draft: ThesisReviewDraft) => void;
}

export function ThesisReview({ thesis, onDraft }: ThesisReviewProps) {
  const { t, i18n } = useTranslation();
  const [impacts, setImpacts] = useAtom(thesisImpactsAtom);
  const [promptIndex, setPromptIndex] = useState(0);
  const { symbol, lastReviewedAt } = thesis;
  const previousReview = impacts[symbol]?.find(
    (impact) => impact.thesisId === thesis.id && impact.thesis.lastReviewedAt === lastReviewedAt,
  );
  const locale = toSupportedLocale(i18n.resolvedLanguage ?? i18n.language);
  const date = (timestamp: number) => formatShortDate(timestamp, locale);
  const prompts = [t('agent.review.evidencePrompt', { symbol }), t('agent.review.riskPrompt', { symbol })];

  useEffect(() => {
    if (lastReviewedAt <= 0 || previousReview) return;
    let disposed = false;
    void loadImpacts(symbol).then((loaded) => {
      if (disposed || loaded.length === 0) return;
      setImpacts((current) => ({
        ...current,
        [symbol]: [...new Map([...(current[symbol] ?? []), ...loaded].map((impact) => [impact.id, impact])).values()],
      }));
    });
    return () => { disposed = true; };
  }, [lastReviewedAt, previousReview, setImpacts, symbol]);

  const openDraft = () => {
    const notes = [
      `${t('agent.review.contextHeading', { symbol })}\n${thesis.summary}`,
      ...(previousReview && previousReview.thesis.summary !== thesis.summary
        ? [`${t('agent.review.lastReviewed', { date: date(lastReviewedAt) })}\n${previousReview.thesis.summary}`] : []),
      ...([
        ['thesis.bull', thesis.bullCase],
        ['thesis.bear', thesis.bearCase],
        ['thesis.catalysts', thesis.catalysts],
        ['thesis.risks', thesis.risks],
      ] as const).flatMap(([key, items]) => items.length ? [`${t(key)}\n${items.join('\n')}`] : []),
      ...(thesis.evidenceRefs.length > 0
        ? [`${t('agent.review.recordedEvidence')}\n${thesis.evidenceRefs.map((ref) => [ref.claim, ref.summary].filter(Boolean).join(' · ')).join('\n')}`]
        : []),
    ];
    onDraft(prompts[promptIndex], { symbol, context: notes.join('\n\n') });
  };

  return (
    <>
      <div className="folio-copilot-review" data-testid="thesis-review">
        <div className="folio-copilot-review-kind">
          <FileText size={16} aria-hidden="true" />
          {t('agent.review.title')}
        </div>
        <h2>{symbol}</h2>
        <p className="folio-copilot-meta">
          {lastReviewedAt > 0
            ? t('agent.review.lastReviewed', { date: date(lastReviewedAt) })
            : t('agent.review.neverReviewed')}
        </p>

        {previousReview && (
          <section className="folio-copilot-review-section">
            <h3>{t('agent.review.previousThesis')}</h3>
            <blockquote>{previousReview.thesis.summary}</blockquote>
          </section>
        )}
        <section className="folio-copilot-review-section">
          <h3>{t('agent.review.currentThesis')}</h3>
          {previousReview ? <p>{thesis.summary}</p> : <blockquote>{thesis.summary}</blockquote>}
          <span className="folio-copilot-meta">{t('agent.review.updated', { date: date(thesis.updatedAt) })}</span>
        </section>

        <section className="folio-copilot-review-section">
          <h3>{t('agent.review.evidenceNeeded')}</h3>
          <div className="folio-copilot-review-questions">
            {prompts.map((prompt, index) => (
              <button key={index} type="button" aria-pressed={index === promptIndex} onClick={() => setPromptIndex(index)}>
                {prompt}
              </button>
            ))}
          </div>
        </section>

        <details className="folio-copilot-evidence">
          <summary><BookOpen size={16} aria-hidden="true" />{t('agent.review.recordedEvidence')}</summary>
          {thesis.evidenceRefs.length > 0 ? (
            <ul>
              {thesis.evidenceRefs.map((evidence, index) => (
                <li key={`${evidence.runId}-${index}`}>
                  <span>{evidence.claim}</span>
                  {evidence.summary && evidence.summary !== evidence.claim && <p>{evidence.summary}</p>}
                  <span className="folio-copilot-meta">{[evidence.capabilityId, evidence.fetchedAt > 0 && date(evidence.fetchedAt)].filter(Boolean).join(' · ')}</span>
                </li>
              ))}
            </ul>
          ) : <p className="folio-copilot-meta">{t('agent.review.evidenceEmpty')}</p>}
        </details>
      </div>

      <div className="folio-copilot-prompt">
        <p>{prompts[promptIndex]}</p>
        <div>
          <span className="folio-copilot-meta">{t('agent.review.promptLabel')}</span>
          <button type="button" className="folio-copilot-prompt-open" onClick={openDraft}
            aria-label={t('agent.review.draftInChat')} title={t('agent.review.draftInChat')}>
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </>
  );
}
