import {
  Briefcase,
  Calculator,
  CheckSquare,
  GitBranch,
  MoonStar,
  Store,
  Terminal,
} from 'lucide-react';

export const MODES = [
  {
    id: 'core',
    name: 'Core Tasks',
    subtitle: 'Projects, boards & focus',
    description: 'Your default Slate workspace with Kanban boards, lists, calendar, My Focus, and collaborations.',
    alwaysEnabled: true,
    available: true,
    comingSoon: false,
    iconName: 'CheckSquare',
    accent: 'blue',
  },
  {
    id: 'religious',
    name: 'Religious Mode',
    subtitle: 'Namaz tracker, daily Ayah & Hadith',
    description: 'Auto-synced daily prayer times, calm 1-click checkoffs, daily Quranic Ayah & authentic Sahih Hadith notifications, and a searchable Guidance Vault.',
    alwaysEnabled: false,
    available: true,
    comingSoon: false,
    iconName: 'MoonStar',
    accent: 'emerald',
  },
  {
    id: 'decision',
    name: 'Decision Tree',
    subtitle: 'Live call branching scripts',
    description: 'Map question-and-answer trees and follow live phone conversations path by path.',
    alwaysEnabled: false,
    available: false,
    comingSoon: true,
    iconName: 'GitBranch',
    accent: 'muted',
  },
  {
    id: 'jobs',
    name: 'Job Applications',
    subtitle: 'Pipeline & recruiter feedback',
    description: 'Track submitted applications, interview stages, recruiter notes, and follow-ups.',
    alwaysEnabled: false,
    available: false,
    comingSoon: true,
    iconName: 'Briefcase',
    accent: 'muted',
  },
  {
    id: 'developer',
    name: 'Developer Mode',
    subtitle: 'Precision sprints & dev tasks',
    description: 'Focused engineering workflows with specs, PR checklists, and sprint tracking.',
    alwaysEnabled: false,
    available: false,
    comingSoon: true,
    iconName: 'Terminal',
    accent: 'muted',
  },
  {
    id: 'business',
    name: 'Business & Shop',
    subtitle: 'Orders, stock & shop ops',
    description: 'Manage shop inventory, daily orders, suppliers, and e-commerce tasks.',
    alwaysEnabled: false,
    available: false,
    comingSoon: true,
    iconName: 'Store',
    accent: 'muted',
  },
  {
    id: 'calc',
    name: 'Calculations',
    subtitle: 'Budgets & quick formulas',
    description: 'Organize lightweight recurring calculations, totals, and financial notes.',
    alwaysEnabled: false,
    available: false,
    comingSoon: true,
    iconName: 'Calculator',
    accent: 'muted',
  },
];

export const MODES_BY_ID = Object.fromEntries(MODES.map((m) => [m.id, m]));

const ICON_MAP = {
  CheckSquare,
  MoonStar,
  GitBranch,
  Briefcase,
  Terminal,
  Store,
  Calculator,
};

export function getModeIcon(modeId) {
  const mode = MODES_BY_ID[modeId];
  return (mode && ICON_MAP[mode.iconName]) || CheckSquare;
}

export function sanitizeModePrefs(raw) {
  const availableIds = new Set(MODES.filter((m) => m.available).map((m) => m.id));
  const incomingEnabled = Array.isArray(raw?.enabledModes)
    ? raw.enabledModes
    : Array.isArray(raw?.enabled_modes)
      ? raw.enabled_modes
      : ['core'];

  const enabled = ['core'];
  for (const id of incomingEnabled) {
    if (typeof id === 'string' && availableIds.has(id) && !enabled.includes(id)) {
      enabled.push(id);
    }
  }

  const candidateActive = raw?.activeMode ?? raw?.active_mode ?? 'core';
  const activeMode = enabled.includes(candidateActive) ? candidateActive : 'core';

  return { activeMode, enabledModes: enabled };
}
