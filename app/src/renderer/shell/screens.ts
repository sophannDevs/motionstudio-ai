// Screen inventory for navigation (SCREEN_SPECIFICATIONS.md; SCREEN_INVENTORY.md NAV). M1 builds Home, My Projects and the Asset Library; M6 the reduced Character Studio (DD-20).
import type { IconName } from '../ui';

export type Availability =
  | { kind: 'built' }
  | { kind: 'planned'; note: string }
  | { kind: 'deferred'; note: string };

export interface ScreenDef {
  id: string;
  path: string;
  label: string;
  icon: IconName;
  group: 'main' | 'system';
  screen?: string;
  availability: Availability;
}

const planned = (note: string): Availability => ({ kind: 'planned', note });

export const SCREENS: readonly ScreenDef[] = [
  { id: 'home', path: '/home', label: 'Home', icon: 'home', group: 'main', screen: 'SCR-01', availability: { kind: 'built' } },
  { id: 'projects', path: '/projects', label: 'My Projects', icon: 'projects', group: 'main', screen: 'SCR-01', availability: { kind: 'built' } },
  // DD-32: a reduced, rule-based AI Studio (DEV-202). The AI Director stays deferred.
  { id: 'ai-studio', path: '/ai-studio', label: 'AI Studio', icon: 'aiStudio', group: 'main', screen: 'SCR-05', availability: { kind: 'built' } },
  { id: 'templates', path: '/templates', label: 'Templates', icon: 'templates', group: 'main', screen: 'SCR-03', availability: planned('Start from a template.') },
  { id: 'library', path: '/library', label: 'Asset Library', icon: 'assets', group: 'main', screen: 'SCR-03', availability: { kind: 'built' } },
  { id: 'characters', path: '/characters', label: 'Character Library', icon: 'characters', group: 'main', screen: 'SCR-04', availability: { kind: 'built' } },
  // DEV-141: Khmer voiceover built ahead of MS-10 by owner decision (2026-12-12); quality gate TE-05 still open.
  { id: 'voice', path: '/voice', label: 'Voice Library', icon: 'voice', group: 'main', screen: 'SCR-07', availability: { kind: 'built' } }, // the approved label; the screen inside is titled Voiceover
  { id: 'export', path: '/export/manager', label: 'Export Manager', icon: 'export', group: 'system', screen: 'SCR-11', availability: { kind: 'built' } },
  // DEV-111: the Export Manager page and the Task center tab; the Models and Processing tabs are not built (SCR-12).
  { id: 'models', path: '/models/tasks', label: 'AI Model Manager', icon: 'models', group: 'system', screen: 'SCR-12', availability: { kind: 'built' } },
  { id: 'settings', path: '/settings', label: 'Settings', icon: 'settings', group: 'system', screen: 'SCR-13', availability: { kind: 'built' } },
];

export const screenById = (id: string) => SCREENS.find((s) => s.id === id);
