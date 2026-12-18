// The built Settings sections (DEV-059: Keyboard shortcuts; DEV-063: Storage, Help & docs, About).
import type { SettingsSnapshot } from '../../../shared/schema';
import { AboutSection } from './AboutSection';
import { HelpSection } from './HelpSection';
import { ShortcutsSection } from './ShortcutsSection';
import { StorageSection } from './StorageSection';

export const BUILT_SECTIONS: ReadonlySet<string> = new Set(['storage', 'shortcuts', 'help', 'about']);

export function SectionBody({ section, snapshot }: { section: string; snapshot: SettingsSnapshot }) {
  switch (section) {
    case 'storage':
      return <StorageSection snapshot={snapshot} />;
    case 'help':
      return <HelpSection />;
    case 'about':
      return <AboutSection />;
    default:
      return <ShortcutsSection snapshot={snapshot} />;
  }
}
