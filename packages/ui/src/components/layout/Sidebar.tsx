import React, { useState } from 'react';
import * as Collapsible from '@radix-ui/react-collapsible';
import { useTranslation } from 'react-i18next';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  ChevronDown,
  CirclePlus,
  Ellipsis,
  Info,
  Layers,
  PanelLeftClose,
  Trash2,
} from 'lucide-react';
import {
  activeSessionIdAtom,
  agentPanelVisibleAtom,
  createSessionAtom,
  deleteSessionAtom,
  navSectionAtom,
  sessionsAtom,
  type NavSection,
} from '../../atoms';
import { useFinagentClient } from '../../client';
import { AboutView } from '../about/AboutView';
import { Dialog } from '../primitives/Dialog';
import { Watchlist } from '../stock/Watchlist';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';
import { navigationGroups, navigationItems } from './navigationSections';

interface SidebarProps {
  compact?: boolean;
  onToggle?: () => void;
  onNavigate?: (section: NavSection) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ compact = false, onToggle, onNavigate }) => {
  const { t } = useTranslation();
  const client = useFinagentClient();
  const createSession = useSetAtom(createSessionAtom);
  const setAgentVisible = useSetAtom(agentPanelVisibleAtom);
  const [navSection, setNavSection] = useAtom(navSectionAtom);
  const [aboutOpen, setAboutOpen] = useState(false);
  const currentSection = navSection === 'sessions' ? 'watchlist' : navSection;
  const collapseLabel = t('navigation.collapseSidebar');
  const expandLabel = t('navigation.expandSidebar');

  const navigate = (section: NavSection) => {
    setNavSection(section);
    onNavigate?.(section);
  };

  const newSession = () => {
    setAgentVisible(true);
    void createSession(client);
  };

  const navButton = (section: NavSection) => {
    const { label, icon: Icon } = navigationItems[section];
    const text = t(`navigation.${label}`);
    const button = (
      <button
        type="button"
        aria-label={text}
        aria-current={currentSection === section ? 'page' : undefined}
        onClick={() => navigate(section)}
        className="folio-nav-item"
      >
        <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
        {!compact && <span>{text}</span>}
      </button>
    );

    return compact ? (
      <Tooltip key={section}>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="right">{text}</TooltipContent>
      </Tooltip>
    ) : <React.Fragment key={section}>{button}</React.Fragment>;
  };

  return (
    <aside
      className="folio-navigation"
      data-compact={compact}
      data-testid="sidebar"
    >
      <div className="folio-nav-brand-row">
        {compact && onToggle ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label={expandLabel} className="folio-nav-brand" data-sidebar-expand onClick={onToggle}>
                <Layers size={24} strokeWidth={2.3} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{expandLabel}</TooltipContent>
          </Tooltip>
        ) : (
          <button type="button" aria-label={t('navigation.homeAria')} className="folio-nav-brand" onClick={() => navigate('today')}>
            <Layers size={24} strokeWidth={2.3} aria-hidden="true" />
            <span>Folio</span>
          </button>
        )}
        {!compact && onToggle && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button type="button" aria-label={collapseLabel} className="folio-shell-icon-button" onClick={onToggle}>
                <PanelLeftClose size={15} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{collapseLabel}</TooltipContent>
          </Tooltip>
        )}
      </div>

      <nav aria-label={t('navigation.globalNavAria')} className="folio-nav-content">
        <div className="folio-nav-scroll">
          {navButton('today')}
          {navigationGroups.map((group) => (
            <React.Fragment key={group.label}>
              <SidebarNavGroup compact={compact} label={t(`navigation.${group.label}`)}>
                {group.sections.map(navButton)}
              </SidebarNavGroup>
              {!compact && currentSection === 'watchlist' && group.sections.includes('watchlist') && (
                <SidebarWorkspaceContext onNewSession={newSession} />
              )}
            </React.Fragment>
          ))}
        </div>
        <div className="folio-nav-footer">
          {navButton('skills')}
          <div className="folio-nav-footer-row">
            {navButton('settings')}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t('navigation.more')}
                  title={t('navigation.more')}
                  className="folio-shell-icon-button"
                  data-current={currentSection === 'profile' || currentSection === 'evaluation'}
                >
                  <Ellipsis size={16} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="right">
                {(['profile', 'evaluation'] as const).map((section) => {
                  const { label, icon: Icon } = navigationItems[section];
                  return (
                    <DropdownMenuItem key={section} onSelect={() => navigate(section)}>
                      <Icon size={14} aria-hidden="true" />
                      <span className="ml-2">{t(`navigation.${label}`)}</span>
                    </DropdownMenuItem>
                  );
                })}
                {(compact || currentSection !== 'watchlist') && (
                  <DropdownMenuItem onSelect={newSession}>
                    <CirclePlus size={14} aria-hidden="true" />
                    <span className="ml-2">{t('navigation.newSession')}</span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setAboutOpen(true)}>
                  <Info size={14} aria-hidden="true" />
                  <span className="ml-2">{t('navigation.aboutTitle')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </nav>

      <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)} title={t('navigation.aboutTitle')}>
        <AboutView />
      </Dialog>
    </aside>
  );
};

const SidebarNavGroup: React.FC<{ compact: boolean; label: string; children: React.ReactNode }> = ({
  compact, label, children,
}) => {
  const [expanded, setExpanded] = useState(true);

  return (
    <Collapsible.Root open={compact || expanded} onOpenChange={setExpanded} className="folio-nav-group">
      {!compact && (
        <Collapsible.Trigger className="folio-nav-group-label">
          {label}
          <ChevronDown size={13} aria-hidden="true" />
        </Collapsible.Trigger>
      )}
      <Collapsible.Content className="folio-nav-group-items">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
};

const SidebarWorkspaceContext: React.FC<{ onNewSession: () => void }> = ({ onNewSession }) => {
  const { t } = useTranslation();
  const client = useFinagentClient();
  const sessions = useAtomValue(sessionsAtom);
  const [activeSessionId, setActiveSessionId] = useAtom(activeSessionIdAtom);
  const setAgentVisible = useSetAtom(agentPanelVisibleAtom);
  const deleteSession = useSetAtom(deleteSessionAtom);

  return (
    <div className="folio-nav-context">
      <section aria-label={t('navigation.watchlist')}>
        <h2>{t('navigation.watchlist')}</h2>
        <div className="folio-nav-watchlist">
          <Watchlist showHeader={false} compact />
        </div>
      </section>
      <section aria-label={t('navigation.sessions')}>
        <div className="folio-nav-context-heading">
          <h2>{t('navigation.sessions')}</h2>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onNewSession}
                aria-label={t('navigation.newSession')}
                className="folio-shell-icon-button"
              >
                <CirclePlus size={15} aria-hidden="true" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">{t('navigation.newSession')}</TooltipContent>
          </Tooltip>
        </div>
        <div className="folio-nav-sessions">
          {sessions.map((session) => (
            <div key={session.id} className="folio-nav-session">
              <button
                type="button"
                aria-pressed={session.id === activeSessionId}
                onClick={() => {
                  setActiveSessionId(session.id);
                  setAgentVisible(true);
                }}
                title={session.title}
                className="folio-nav-session-select"
              >
                <span>{session.title}</span>
              </button>
              <button
                type="button"
                onClick={() => void deleteSession(client, session.id)}
                aria-label={t('navigation.deleteSession', { title: session.title })}
                className="folio-shell-icon-button folio-nav-session-delete"
              >
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </div>
          ))}
          {sessions.length === 0 && <p>{t('navigation.noSessions')}</p>}
        </div>
      </section>
    </div>
  );
};
