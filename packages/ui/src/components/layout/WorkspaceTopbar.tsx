import React from 'react';
import { ChevronRight, PanelRight } from 'lucide-react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { agentPanelVisibleAtom, navSectionAtom } from '../../atoms';
import { Button } from '../primitives/Button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { navigationGroups, navigationItems } from './navigationSections';

export const WorkspaceTopbar: React.FC = () => {
  const { t } = useTranslation();
  const navSection = useAtomValue(navSectionAtom);
  const setNavSection = useSetAtom(navSectionAtom);
  const [agentVisible, setAgentVisible] = useAtom(agentPanelVisibleAtom);
  const section = navSection === 'sessions' ? 'watchlist' : navSection;
  const label = t(`navigation.${navigationItems[section].label}`);
  const group = navigationGroups.find((entry) => entry.sections.includes(section));
  const groupLabel = section === 'today' ? t('navigation.portfolio') : group && t(`navigation.${group.label}`);

  return (
    <header className="folio-location-bar" data-tauri-drag-region>
      <nav aria-label={t('navigation.breadcrumbAria')} className="folio-location-trail">
        {groupLabel && groupLabel !== label && (
          <>
            {section === 'today' ? (
              <button type="button" className="folio-location-parent" onClick={() => setNavSection('portfolio')}>
                {groupLabel}
              </button>
            ) : <span className="folio-location-parent">{groupLabel}</span>}
            <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </>
        )}
        <span className="folio-location-current" aria-current="page">{label}</span>
      </nav>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t('navigation.agentPanelLabel')}
            aria-pressed={agentVisible}
            data-agent-toggle
            onClick={() => setAgentVisible((visible) => !visible)}
            className="folio-location-agent-button"
          >
            <PanelRight size={16} strokeWidth={1.7} aria-hidden="true" />
            <span>{t('agent.panel.title')}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t('agent.panel.title')}</TooltipContent>
      </Tooltip>
    </header>
  );
};
