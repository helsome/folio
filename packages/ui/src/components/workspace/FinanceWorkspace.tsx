import React from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import type { WorkspaceView } from '@finagent/core';
import { navSectionAtom, activeSymbolAtom, activeViewAtom, watchlistAtom } from '../../atoms';
import { Button } from '../primitives/Button';
import { SecurityHeader } from './SecurityHeader';
import { OverviewView } from './OverviewView';
import { FinancialsView } from './FinancialsView';
import { NewsView } from './NewsView';
import { ChartView } from './ChartView';
import { PortfolioSection } from './PortfolioSection';
import { AlertsSection } from './AlertsSection';
import { SkillsView } from '../settings/SkillsView';
import { SettingsView } from '../settings/SettingsView';
import { ResearchPanel } from '../research/ResearchPanel';
import { ThesisPanel } from '../thesis/ThesisPanel';
import { CompareWorkspace } from '../compare/CompareWorkspace';
import { TodayView } from '../today/TodayView';
import { DiscoverView } from '../discover/DiscoverView';
import { EvaluationCenter } from '../evaluation/EvaluationCenter';
import { EventsView } from '../events/EventsView';
import { ProfileSecurityView } from '../profile/ProfileSecurityView';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';

const WORKSPACE_TABS = ['overview', 'chart', 'financials', 'news'] as const;

export const FinanceWorkspace: React.FC = () => {
  const navSection = useAtomValue(navSectionAtom);

  let content: React.ReactNode;
  switch (navSection) {
    case 'discover':
      content = <DiscoverView />;
      break;
    case 'today':
      content = <TodayView />;
      break;
    case 'portfolio':
      content = <PortfolioSection />;
      break;
    case 'alerts':
      content = <AlertsSection />;
      break;
    case 'events':
      content = <EventsView />;
      break;
    case 'profile':
      content = <ProfileSecurityView />;
      break;
    case 'skills':
      content = <SkillsView />;
      break;
    case 'settings':
      content = <SettingsView />;
      break;
    case 'research':
      content = <ResearchPanel />;
      break;
    case 'thesis':
      content = <ThesisPanel />;
      break;
    case 'compare':
      content = <CompareWorkspace />;
      break;
    case 'evaluation':
      content = <EvaluationCenter />;
      break;
    case 'sessions':
    case 'watchlist':
    default:
      content = <SecurityWorkspace />;
  }

  return (
    <div className="folio-finance-workspace h-full" data-testid="finance-workspace">
      {content}
    </div>
  );
};

const SecurityWorkspace: React.FC = () => {
  const { t } = useTranslation();
  const activeSymbol = useAtomValue(activeSymbolAtom);
  const activeView = useAtomValue(activeViewAtom);
  const setActiveView = useSetAtom(activeViewAtom);

  if (!activeSymbol) return <SecurityPicker />;

  return (
    <div className="folio-security-workspace flex h-full flex-col bg-background">
      <SecurityHeader key={activeSymbol} />
      <Tabs
        className="flex min-h-0 flex-1 flex-col"
        value={activeView === 'portfolio' ? 'overview' : activeView}
        onValueChange={(value) => setActiveView(value as WorkspaceView)}
      >
        <div className="shrink-0 overflow-x-auto border-b border-border bg-surface px-3">
          <TabsList aria-label={t('navigation.workspaceTabs')} className="border-0">
            {WORKSPACE_TABS.map((view) => (
              <TabsTrigger key={view} value={view} className="whitespace-nowrap">
                {t(`security.workspace.${view}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        {WORKSPACE_TABS.map((view) => (
          <TabsContent key={view} value={view} className="mt-0 min-h-0 flex-1 overflow-y-auto">
            <ActiveView view={view} symbol={activeSymbol} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
};

const SecurityPicker: React.FC = () => {
  const { t } = useTranslation();
  const watchlist = useAtomValue(watchlistAtom);
  const setActiveSymbol = useSetAtom(activeSymbolAtom);
  const setNavSection = useSetAtom(navSectionAtom);

  return (
    <div className="flex h-full items-center justify-center bg-surface p-6 text-center">
      <div className="w-full max-w-md">
        <h1 className="text-lg font-semibold">{t('security.workspace.emptyTitle')}</h1>
        <p className="mx-auto mt-2 max-w-sm text-[13px] leading-5 text-text-muted">
          {t('security.workspace.emptySubtitle')}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {watchlist.slice(0, 4).map((symbol) => (
            <Button key={symbol} variant="outline" size="sm" onClick={() => setActiveSymbol(symbol)}>
              {symbol}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <Button variant="link" size="sm" onClick={() => setNavSection('today')}>
            {t('today.overview')}
          </Button>
          <Button variant="link" size="sm" onClick={() => setNavSection('discover')}>
            {t('security.workspace.goDiscover')}
          </Button>
        </div>
      </div>
    </div>
  );
};

const ActiveView: React.FC<{ view: WorkspaceView; symbol: string }> = ({ view, symbol }) => {
  switch (view) {
    case 'chart':
      return <ChartView />;
    case 'financials':
      return <FinancialsView key={symbol} />;
    case 'news':
      return <NewsView />;
    case 'overview':
    case 'portfolio':
    default:
      return <OverviewView key={symbol} />;
  }
};
