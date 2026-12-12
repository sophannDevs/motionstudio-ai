// Screen inventory for navigation (SCREEN_SPECIFICATIONS.md; SCREEN_INVENTORY.md NAV). Only Home is built in M0.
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
  { id: 'projects', path: '/projects', label: 'My Projects', icon: 'projects', group: 'main', screen: 'SCR-01', availability: planned('Project list, open and manage (PROJ-02).') },
  { id: 'ai-studio', path: '/ai-studio', label: 'AI Studio', icon: 'aiStudio', group: 'main', screen: 'SCR-05', availability: { kind: 'deferred', note: 'The AI Director is deferred; it is not part of the MVP.' } },
  { id: 'templates', path: '/templates', label: 'Templates', icon: 'templates', group: 'main', screen: 'SCR-03', availability: planned('Start from a template (PROJ-06, Could).') },
  { id: 'library', path: '/library', label: 'Asset Library', icon: 'assets', group: 'main', screen: 'SCR-03', availability: planned('Import and manage assets.') },
  { id: 'characters', path: '/characters', label: 'Character Library', icon: 'characters', group: 'main', screen: 'SCR-04', availability: planned('Characters (reduced scope in the MVP).') },
  { id: 'voice', path: '/voice', label: 'Voice Library', icon: 'voice', group: 'main', screen: 'SCR-07', availability: { kind: 'deferred', note: 'Voice is a Should feature behind gate TE-05; the MVP ships no voice model.' } },
  { id: 'export', path: '/export', label: 'Export Manager', icon: 'export', group: 'system', screen: 'SCR-11', availability: planned('Video export.') },
  { id: 'models', path: '/models', label: 'AI Model Manager', icon: 'models', group: 'system', screen: 'SCR-12', availability: planned('Task center (Must); the Models tab is Should.') },
  { id: 'settings', path: '/settings', label: 'Settings', icon: 'settings', group: 'system', screen: 'SCR-13', availability: planned('Preferences, folders and storage (SYS-05).') },
];

export const screenById = (id: string) => SCREENS.find((s) => s.id === id);
