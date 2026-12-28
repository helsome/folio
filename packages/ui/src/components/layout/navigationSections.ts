import {
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesCombined,
  Compass,
  FileText,
  FlaskConical,
  GitCompareArrows,
  LayoutDashboard,
  Settings,
  UserRound,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import type { NavSection } from '../../atoms';

export type NavigationItem = { label: string; icon: LucideIcon };

export const navigationItems = {
  today: { label: 'today', icon: LayoutDashboard },
  discover: { label: 'discover', icon: Compass },
  watchlist: { label: 'workspace', icon: ChartNoAxesCombined },
  sessions: { label: 'sessions', icon: ChartNoAxesCombined },
  portfolio: { label: 'portfolio', icon: BriefcaseBusiness },
  compare: { label: 'compare', icon: GitCompareArrows },
  alerts: { label: 'alerts', icon: Bell },
  research: { label: 'research', icon: BookOpen },
  thesis: { label: 'thesis', icon: FileText },
  skills: { label: 'skills', icon: Workflow },
  evaluation: { label: 'evaluation', icon: FlaskConical },
  events: { label: 'events', icon: CalendarDays },
  profile: { label: 'profile', icon: UserRound },
  settings: { label: 'settings', icon: Settings },
} satisfies Record<NavSection, NavigationItem>;

export const navigationGroups: { label: string; sections: NavSection[] }[] = [
  { label: 'marketGroup', sections: ['watchlist', 'discover', 'compare'] },
  { label: 'portfolioGroup', sections: ['portfolio', 'events', 'alerts'] },
  { label: 'researchGroup', sections: ['research', 'thesis'] },
];
