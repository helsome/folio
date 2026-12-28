import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Allotment, LayoutPriority, type AllotmentHandle } from 'allotment';
import 'allotment/dist/style.css';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import { agentDrawerModeAtom, agentPanelVisibleAtom, type NavSection } from '../../atoms';
import { readPersisted, writePersisted } from '../../lib/persistedPrefs';
import { ErrorBoundary } from '../primitives/ErrorBoundary';
import { Sidebar } from './Sidebar';
import { FinanceWorkspace } from '../workspace/FinanceWorkspace';
import { AgentPanel } from '../agent/AgentPanel';
import { WorkspaceTopbar } from './WorkspaceTopbar';

const SIZES_KEY = 'allotmentSizes';
const COLLAPSED_KEY = 'sidebarCollapsed';
const DEFAULT_SIZES = [204, 800, 320];
const RAIL_WIDTH = 56;
const SIDEBAR_MIN_WIDTH = 184;
const SIDEBAR_MAX_WIDTH = 360;
const AGENT_MIN_WIDTH = 320;
const WORKSPACE_MIN_WIDTH = 460;
const AGENT_DRAWER_BREAKPOINT = 980;
const SIDEBAR_RAIL_BREAKPOINT = 1180;

function viewportWidth(): number {
  return typeof window === 'undefined' ? 1440 : window.innerWidth;
}

function readPaneSizes(): number[] {
  const sizes = readPersisted<unknown>(SIZES_KEY, DEFAULT_SIZES);
  return Array.isArray(sizes)
    && sizes.length === DEFAULT_SIZES.length
    && sizes.every((size) => typeof size === 'number' && Number.isFinite(size) && size > 0)
    ? sizes
    : DEFAULT_SIZES;
}

export const WorkbenchShell: React.FC = () => {
  const { t } = useTranslation();
  const [agentPanelVisible, setAgentPanelVisible] = useAtom(agentPanelVisibleAtom);
  const [agentDrawerMode, setAgentDrawerMode] = useAtom(agentDrawerModeAtom);
  const [width, setWidth] = useState(viewportWidth);
  const [sizes, setSizes] = useState(readPaneSizes);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => readPersisted<boolean>(COLLAPSED_KEY, false) === true);
  const [sidebarDrawerOpen, setSidebarDrawerOpen] = useState(false);
  const compactViewport = width < SIDEBAR_RAIL_BREAKPOINT;
  const useAgentDrawer = width < AGENT_DRAWER_BREAKPOINT;
  const compactSidebar = compactViewport || sidebarCollapsed;
  const showDockedAgent = !useAgentDrawer && agentPanelVisible;
  const agentDrawerOpen = useAgentDrawer && agentDrawerMode && agentPanelVisible;
  const workspaceRef = useRef<HTMLDivElement>(null);
  const allotmentRef = useRef<AllotmentHandle>(null);
  const wasCompact = useRef(compactSidebar);

  useEffect(() => {
    const onResize = () => setWidth(viewportWidth());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useLayoutEffect(() => {
    setAgentDrawerMode(useAgentDrawer);
    return () => setAgentDrawerMode(false);
  }, [setAgentDrawerMode, useAgentDrawer]);

  useEffect(() => {
    const restoreWidth = !compactSidebar && wasCompact.current;
    wasCompact.current = compactSidebar;
    if (!restoreWidth) return;

    // Wait for Allotment's resize observer to apply the new viewport and the
    // docked pane before resetting the sidebar to its preferred width.
    let restoreFrame = window.requestAnimationFrame(() => {
      restoreFrame = window.requestAnimationFrame(() => allotmentRef.current?.reset());
    });
    return () => window.cancelAnimationFrame(restoreFrame);
  }, [compactSidebar]);

  useEffect(() => {
    if (!compactViewport || agentDrawerOpen) setSidebarDrawerOpen(false);
  }, [agentDrawerOpen, compactViewport]);

  const sidebarSize = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, sizes[0]));
  const agentSize = Math.max(AGENT_MIN_WIDTH, sizes[2]);
  const initialSidebarSize = compactSidebar ? RAIL_WIDTH : sidebarSize;
  const initialAgentSize = Math.min(agentSize, Math.max(AGENT_MIN_WIDTH, width - initialSidebarSize - WORKSPACE_MIN_WIDTH));

  const toggleSidebar = () => {
    if (compactViewport) {
      setSidebarDrawerOpen((open) => !open);
      return;
    }
    const collapsed = !sidebarCollapsed;
    setSidebarCollapsed(collapsed);
    writePersisted(COLLAPSED_KEY, collapsed);
  };

  const handleDragEnd = ([sidebar, workspace, agent]: number[]) => {
    const next = [compactSidebar ? sidebarSize : sidebar, workspace, agent || agentSize];
    setSizes(next);
    writePersisted(SIZES_KEY, next);
  };

  const navigateFromRail = (section: NavSection) => {
    if (compactSidebar && section === 'watchlist') toggleSidebar();
  };

  return (
    <div ref={workspaceRef} className="folio-workbench relative min-h-0 flex-1 overflow-hidden">
      <Allotment
        ref={allotmentRef}
        proportionalLayout={false}
        separator={false}
        defaultSizes={[initialSidebarSize, Math.max(1, width - initialSidebarSize - initialAgentSize), initialAgentSize]}
        onDragEnd={handleDragEnd}
        onVisibleChange={(pane, visible) => {
          if (pane === 2 && !useAgentDrawer) setAgentPanelVisible(visible);
        }}
      >
        <Allotment.Pane
          minSize={compactSidebar ? RAIL_WIDTH : SIDEBAR_MIN_WIDTH}
          maxSize={compactSidebar ? RAIL_WIDTH : SIDEBAR_MAX_WIDTH}
          preferredSize={sidebarSize}
        >
          <Sidebar compact={compactSidebar} onToggle={toggleSidebar} onNavigate={navigateFromRail} />
        </Allotment.Pane>
        <Allotment.Pane minSize={useAgentDrawer ? 1 : WORKSPACE_MIN_WIDTH} priority={LayoutPriority.High}>
          <ErrorBoundary>
            <div className="flex h-full min-h-0 flex-col">
              <WorkspaceTopbar />
              <div className="min-h-0 flex-1">
                <FinanceWorkspace />
              </div>
            </div>
          </ErrorBoundary>
        </Allotment.Pane>
        <Allotment.Pane minSize={AGENT_MIN_WIDTH} preferredSize={agentSize} snap visible={showDockedAgent}>
          {!useAgentDrawer && (
            <div className="h-full" hidden={!showDockedAgent}>
              <ErrorBoundary>
                <AgentPanel />
              </ErrorBoundary>
            </div>
          )}
        </Allotment.Pane>
      </Allotment>

      <WorkbenchDrawer
        open={compactViewport && sidebarDrawerOpen && !agentDrawerOpen}
        onOpenChange={setSidebarDrawerOpen}
        title={t('navigation.globalNavAria')}
        side="left"
        returnFocus={() => workspaceRef.current?.querySelector<HTMLButtonElement>('[data-sidebar-expand]')?.focus()}
      >
        <Sidebar
          onToggle={() => setSidebarDrawerOpen(false)}
          onNavigate={(section) => {
            if (section !== 'watchlist') setSidebarDrawerOpen(false);
          }}
        />
      </WorkbenchDrawer>

      <WorkbenchDrawer
        open={agentDrawerOpen}
        onOpenChange={setAgentPanelVisible}
        title={t('agent.panel.title')}
        side="right"
        returnFocus={() => workspaceRef.current?.querySelector<HTMLButtonElement>('[data-agent-toggle]')?.focus()}
      >
        <ErrorBoundary>
          <AgentPanel />
        </ErrorBoundary>
      </WorkbenchDrawer>
    </div>
  );
};

interface WorkbenchDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  side: 'left' | 'right';
  returnFocus: () => void;
  children: React.ReactNode;
}

const WorkbenchDrawer: React.FC<WorkbenchDrawerProps> = ({
  open, onOpenChange, title, side, returnFocus, children,
}) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Overlay className="folio-workbench-backdrop" />
    <DialogPrimitive.Content
      className="folio-workbench-drawer"
      data-side={side}
      aria-describedby={undefined}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        returnFocus();
      }}
    >
      <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
      {children}
    </DialogPrimitive.Content>
  </DialogPrimitive.Root>
);
