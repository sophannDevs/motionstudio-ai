// SCR-13 Settings, reduced in M8 (DD-22, DD-25; DEV-059). Its own frame without the app sidebar, as the design
// shows (design/screenshots/1440x900/13-settings.png): the shared AppHeader with the real save state and no
// "Simulated" label, the 236 px section navigation with only Keyboard shortcuts built and the other sections listed
// as planned with a reason, and an 880 px column. Loading, a failed load, and a damaged, newer, unusable or
// unwritable settings file each have a state (SCR-13 "states to add"; DATABASE_SCHEMA §6).
import { Link, Navigate, useParams } from 'react-router';
import { href, useGo } from '../../nav';
import type { SettingsNotice, SettingsSave } from '../../../shared/schema';
import { AppHeader } from '../../shell/AppHeader';
import { HelpDialog } from '../../shell/HelpDialog';
import { ProjectRuntime } from '../../shell/ProjectRuntime';
import { useProjectStore } from '../../state/projectStore';
import { reloadSettings, useSettingsStore } from '../../state/settingsStore';
import { Button, ErrorState, Icon, Spinner, type IconName } from '../../ui';
import { cx } from '../../ui/cx';
import { ShortcutsSection } from './ShortcutsSection';

interface SectionDef {
  id: string;
  label: string;
  icon: IconName;
  /** Unbuilt sections are listed with what they will hold (DD-22, DD-25). */
  planned?: string;
}

/** The design's sections, in its order (SI:798-806). */
export const SETTINGS_NAV: readonly SectionDef[] = [
  { id: 'general', label: 'General', icon: 'settingsGear', planned: 'Accent colour, text size, motion and what opens at launch.' },
  { id: 'editor', label: 'Editor', icon: 'settings', planned: 'Defaults for new projects, autosave and undo depth.' },
  { id: 'performance', label: 'Performance', icon: 'performance', planned: 'Preview quality, hardware acceleration and resource limits.' },
  { id: 'ai', label: 'AI', icon: 'aiStudio', planned: 'AI models and their options come with the AI features of a later version.' },
  { id: 'storage', label: 'Storage', icon: 'storage', planned: 'Project, export and cache folders.' },
  { id: 'privacy', label: 'Privacy & security', icon: 'privacy', planned: 'What is kept on this computer, and removing it.' },
  { id: 'shortcuts', label: 'Keyboard shortcuts', icon: 'keyboard' },
  { id: 'help', label: 'Help & docs', icon: 'help', planned: 'Help articles and guides.' },
  { id: 'about', label: 'About', icon: 'info', planned: 'Version, licences and updates.' },
];

const SAVE_TEXT: Record<SettingsSave, string> = {
  saved: 'Changes save automatically',
  saving: 'Saving…',
  failed: 'Not saved: the settings file could not be written',
  readOnly: 'Not saved: changes last until you quit',
};

const READ_ONLY_TAIL = 'Defaults apply, and changes last only until you quit.';
function noticeText(n: SettingsNotice, save: SettingsSave): string {
  switch (n) {
    case 'damaged':
      return save === 'readOnly'
        ? `The settings file was damaged and could not be set aside, so it is left as it is. ${READ_ONLY_TAIL}`
        : 'Settings were reset because the file was damaged. The damaged file was set aside.';
    case 'restored':
      return 'The settings file was damaged, so the last good copy was restored.';
    case 'newer':
      return `These settings were saved by a newer version of MotionStudio AI, so this version leaves them unchanged. ${READ_ONLY_TAIL}`;
    case 'notAFile':
      return `The settings file is a link or a folder, so it was not read or changed. ${READ_ONLY_TAIL}`;
    case 'unreadable':
      return `The settings file could not be read. ${READ_ONLY_TAIL}`;
  }
}

function SaveState() {
  const status = useSettingsStore((s) => s.status);
  const save = useSettingsStore((s) => s.snapshot?.save);
  const text = status === 'loading' ? 'Loading settings…' : status === 'failed' || !save ? 'Settings are not available' : SAVE_TEXT[save];
  const bad = status === 'failed' || save === 'failed' || save === 'readOnly';
  return (
    <span role="status" data-save={save ?? status} className={cx('flex items-center gap-5 text-label', bad ? 'text-warning-text' : 'text-fg-2')}>
      {save === 'saved' ? <Icon name="success" size={13} className="text-success-text" /> : bad ? <Icon name="warning" size={13} /> : null}
      {text}
    </span>
  );
}

function HeaderActions() {
  const go = useGo();
  const projectOpen = useProjectStore((s) => s.doc !== null);
  return (
    <>
      <SaveState />
      <Button size="sm" variant="ghost" icon="home" onClick={() => go({ to: 'home' })}>
        Home
      </Button>
      {/* The design's header links (Settings.dc.html:46), disabled with a reason when they cannot be used. */}
      <Button size="sm" disabledReason="The AI Model Manager comes in a later version.">
        AI Models
      </Button>
      <Button size="sm" icon="editor" {...(projectOpen ? {} : { disabledReason: 'Open or create a project first.' })} onClick={() => go({ to: 'editor' })}>
        Open editor
      </Button>
    </>
  );
}

function SettingsNav({ current }: { current: string }) {
  return (
    <nav aria-label="Settings sections" className="w-236 shrink-0 overflow-y-auto border-r border-line-subtle bg-panel p-12">
      <ul className="flex flex-col gap-2">
        {SETTINGS_NAV.map((s) =>
          s.planned ? (
            <li key={s.id} data-planned={s.id} title={`Planned: ${s.planned}`} className="flex h-32 items-center gap-9 rounded-md px-10 text-body text-fg-3">
              <Icon name={s.icon} />
              <span className="flex-1">{s.label}</span>
              <span aria-hidden="true" className="rounded-full border border-line px-6 text-[10.5px] font-semibold">
                Planned
              </span>
              <span className="sr-only">, planned: {s.planned}</span>
            </li>
          ) : (
            <li key={s.id}>
              <Link
                to={href({ to: 'settings', section: s.id })}
                aria-current={current === s.id ? 'page' : undefined}
                className={cx('flex h-32 items-center gap-9 rounded-md px-10 text-body', current === s.id ? 'bg-selected font-semibold text-fg' : 'text-fg-2 hover:bg-raised')}
              >
                <Icon name={s.icon} />
                <span className="flex-1">{s.label}</span>
              </Link>
            </li>
          ),
        )}
      </ul>
      <p className="px-10 pt-10 text-label text-fg-muted">The other sections come in later versions.</p>
    </nav>
  );
}

function Body() {
  const status = useSettingsStore((s) => s.status);
  const snapshot = useSettingsStore((s) => s.snapshot);
  const error = useSettingsStore((s) => s.error);
  if (status === 'loading') return <Spinner label="Loading settings" />;
  if (status === 'failed' || !snapshot) {
    return (
      <ErrorState
        title="Settings could not be loaded"
        action={
          <Button size="sm" onClick={() => void reloadSettings()}>
            Try again
          </Button>
        }
      >
        {error ?? ''} Shortcuts use their defaults until they load.
      </ErrorState>
    );
  }
  return (
    <>
      {snapshot.notice ? (
        <p role="alert" data-notice={snapshot.notice} className="flex items-start gap-8 rounded-lg border border-warning-text/50 bg-card px-12 py-10 text-body text-fg">
          <Icon name="warning" className="mt-2 shrink-0 text-warning-text" />
          {noticeText(snapshot.notice, snapshot.save)}
        </p>
      ) : null}
      {snapshot.save === 'failed' ? (
        <p role="alert" data-notice="saveFailed" className="flex items-start gap-8 rounded-lg border border-warning-text/50 bg-card px-12 py-10 text-body text-fg">
          <Icon name="warning" className="mt-2 shrink-0 text-warning-text" />
          Your latest change could not be saved. It applies until you quit, and saving is tried again at your next change and when you quit.
        </p>
      ) : null}
      <ShortcutsSection snapshot={snapshot} />
    </>
  );
}

export function SettingsScreen() {
  const { section } = useParams();
  if (section !== 'shortcuts') return <Navigate to={href({ to: 'settings', section: 'shortcuts' })} replace />;
  return (
    <div className="flex h-full flex-col bg-app">
      <AppHeader title="Settings" leading={<span className="text-label text-fg-2">App preferences</span>} actions={<HeaderActions />} />
      <div className="flex min-h-0 flex-1">
        <SettingsNav current={section} />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-880 flex-col gap-16 px-26 pb-40 pt-22">
            <Body />
          </div>
        </main>
      </div>
      <HelpDialog />
      <ProjectRuntime />
    </div>
  );
}
