import { afterAll, beforeAll, describe, expect, it, mock } from 'bun:test';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { createStore, Provider } from 'jotai';
import type { InvestmentThesis, SessionMeta, ThesisImpact } from '@finagent/core';
import { activeSessionIdAtom, activeSymbolAtom, messagesAtomFamily, navSectionAtom } from '../../atoms';
import { thesesAtom, thesisImpactsAtom } from '../../atoms/thesisAtoms';
import { todayReviewIdAtom } from '../../atoms/todayAtoms';
import { fallbackClient, FinagentClientProvider, type FinagentClient } from '../../client';
import { I18nextProvider, makeTestI18n } from '../../test/i18nTest';
import { installHappyDom } from '../../test/setupHappyDom';
import { AgentPanel } from './AgentPanel';

let restoreDom: (() => void) | undefined;

beforeAll(() => { restoreDom = installHappyDom().restore; });
afterAll(() => { restoreDom?.(); });

const reviewedAt = Date.UTC(2025, 9, 8);
const thesis: InvestmentThesis = {
  id: 'review-me',
  symbol: 'NVDA.US',
  stance: 'neutral',
  summary: 'New production costs might squeeze margins.',
  bullCase: ['Demand remains strong.'],
  bearCase: [],
  catalysts: [],
  risks: ['Rising manufacturing costs.'],
  evidenceRefs: [{
    claim: 'Revenue growth accelerated.',
    capabilityId: 'financial.results',
    runId: 'latest-report',
    fetchedAt: reviewedAt,
    summary: 'Reported Q3 results.',
  }],
  createdAt: reviewedAt,
  lastReviewedAt: reviewedAt,
  updatedAt: Date.UTC(2025, 9, 23),
};

const review: ThesisImpact = {
  id: 'review',
  thesisId: thesis.id,
  symbol: thesis.symbol,
  kind: 'unchanged',
  evaluatedAt: reviewedAt,
  summary: 'Reviewed the previous outlook.',
  evidence: [],
  thesis: { ...thesis, summary: 'Growth was expected to improve margins.', updatedAt: reviewedAt },
};

async function renderPanel(sessionId: string | null) {
  const store = createStore();
  const i18n = makeTestI18n('en-US');
  const existingSession: SessionMeta = {
    id: 'first-chat', title: 'New conversation', status: 'idle', createdAt: reviewedAt, updatedAt: reviewedAt, messageCount: 0,
  };
  const startRun = mock<FinagentClient['kernel']['startRun']>(async (sessionId, content) => ({
    ok: true, data: { id: 'run-1', sessionId, status: 'running', input: content, startedAt: reviewedAt },
  }));
  const createSession = mock<FinagentClient['kernel']['createSession']>(async () => ({ ok: true, data: existingSession }));
  const client: FinagentClient = { ...fallbackClient, kernel: { ...fallbackClient.kernel, createSession, startRun } };
  const otherThesis = { ...thesis, id: 'same-symbol', summary: 'Other thesis with same symbol.', evidenceRefs: [] };
  store.set(thesesAtom, [otherThesis, thesis]);
  store.set(thesisImpactsAtom, { [thesis.symbol]: [review] });
  store.set(navSectionAtom, 'today');
  store.set(todayReviewIdAtom, thesis.id);
  store.set(activeSessionIdAtom, sessionId);
  store.set(activeSymbolAtom, 'AAPL.US');

  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <I18nextProvider i18n={i18n}>
        <Provider store={store}>
          <FinagentClientProvider client={client}><AgentPanel /></FinagentClientProvider>
        </Provider>
      </I18nextProvider>,
    );
  });
  return {
    client, store, i18n, startRun, createSession, container,
    button: (key: string) => container.querySelector<HTMLButtonElement>(`button[aria-label="${i18n.t(key)}"]`),
    input: () => container.querySelector<HTMLTextAreaElement>('[data-testid="agent-input"]'),
    dispose: async () => {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe('AgentPanel thesis context', () => {
  it('drafts the selected thesis and its evidence and sends only from the chat composer', async () => {
    const panel = await renderPanel(null);
    try {
      expect(panel.container.textContent).toContain(thesis.summary);
      expect(panel.container.textContent).toContain(review.thesis.summary);
      expect(panel.container.textContent).toContain(thesis.evidenceRefs[0].claim);
      expect(panel.container.textContent).not.toContain('Other thesis');
      const riskPrompt = panel.container.querySelectorAll<HTMLButtonElement>('.folio-copilot-review-questions button')[1];
      await act(async () => riskPrompt.click());
      await act(async () => panel.button('agent.review.draftInChat')?.click());
      expect(panel.store.get(todayReviewIdAtom)).toBeNull();
      expect(panel.input()?.value).toBe(panel.i18n.t('agent.review.riskPrompt', { symbol: thesis.symbol }));
      expect(panel.createSession).not.toHaveBeenCalled();
      expect(panel.startRun).not.toHaveBeenCalled();

      await act(async () => panel.button('agent.panel.sendMessage')?.click());
      expect(panel.createSession).toHaveBeenCalledTimes(1);
      expect(panel.startRun).toHaveBeenCalledTimes(1);
      const [sessionId, content, context] = panel.startRun.mock.calls[0];
      expect(sessionId).toBe('first-chat');
      expect(content).toContain(panel.i18n.t('agent.review.riskPrompt', { symbol: thesis.symbol }));
      expect(content).toContain(thesis.summary);
      expect(content).toContain(thesis.evidenceRefs[0].claim);
      expect(context).toEqual({ activeSymbol: thesis.symbol, activeView: 'overview' });
      expect(panel.store.get(activeSymbolAtom)).toBe('AAPL.US');
    } finally {
      await panel.dispose();
    }
  });

  it('returns to actual chat history and discards review drafts when sessions change', async () => {
    const panel = await renderPanel('existing-chat');
    try {
      await act(async () => {
        panel.store.set(messagesAtomFamily('existing-chat'), [{
          id: 'saved-message', role: 'user', content: 'A previous conversation.', timestamp: reviewedAt,
        }]);
        panel.button('agent.review.backToChat')?.click();
      });
      expect(panel.container.textContent).toContain('A previous conversation.');
      expect(panel.store.get(todayReviewIdAtom)).toBeNull();

      await act(async () => panel.store.set(todayReviewIdAtom, 'same-symbol'));
      expect(panel.container.textContent).toContain('Other thesis with same symbol.');
      expect(panel.container.textContent).not.toContain(review.thesis.summary);
      await act(async () => panel.store.set(activeSessionIdAtom, 'second-chat'));
      expect(panel.store.get(todayReviewIdAtom)).toBeNull();
      expect(panel.container.querySelector('[data-testid="thesis-review"]')).toBeNull();

      await act(async () => panel.store.set(todayReviewIdAtom, thesis.id));
      await act(async () => panel.button('agent.review.draftInChat')?.click());
      expect(panel.input()?.value).toContain(thesis.symbol);
      await act(async () => panel.store.set(activeSessionIdAtom, 'existing-chat'));
      expect(panel.input()?.value).toBe('');
      expect(panel.container.querySelector('[data-testid="thesis-draft-context"]')).toBeNull();
      expect(panel.container.textContent).toContain('A previous conversation.');
      expect(panel.startRun).not.toHaveBeenCalled();
    } finally {
      await panel.dispose();
    }
  });
});
