// SCR-01 Home (M1): New project and Open, the recent-projects list with search, and the quick starts.
// Ctrl+N and Ctrl+O arrive here as ?new=1 and ?open=1 (IS:528: they must act, not only open the palette).
import { useEffect, useState } from 'react';
import { LEAVE_OK, useGo } from '../../nav';
import { useSearchParams } from 'react-router';
import { Button, Icon, type IconName } from '../../ui';
import { PageToolbar } from '../../shell/AppHeader';
import { cx } from '../../ui/cx';
import { NewProjectDialog } from './NewProjectDialog';
import { RecentProjects } from './RecentProjects';
import { errorText, openProjectFromDialog } from '../../state/projectActions';
import { toast } from '../../state/toastStore';

const AI = 'Not part of the MVP: the AI Director is deferred.';

interface QuickStart {
  id: string;
  icon: IconName;
  title: string;
  description: string;
  reason?: string;
  tone: 'accent' | 'teal' | 'neutral';
}

const QUICK_STARTS: QuickStart[] = [
  { id: 'workflow', icon: 'workflow', title: 'Start guided workflow', description: 'From new project to export', reason: 'Not available yet: the guided workflow comes in a later version.', tone: 'accent' },
  { id: 'ai', icon: 'aiStudio', title: 'Create with AI', description: 'Prompt → storyboard → edit', reason: AI, tone: 'teal' },
  { id: 'script', icon: 'script', title: 'Create from script', description: 'Paste dialogue, map characters', reason: 'Not part of the MVP: script mode is deferred.', tone: 'accent' },
  { id: 'template', icon: 'templates', title: 'Start from a template', description: 'Lessons, stories, social', reason: 'Not available yet: templates come in a later version.', tone: 'neutral' },
];

const TONE: Record<QuickStart['tone'], string> = {
  accent: 'bg-selected text-accent-text',
  teal: 'bg-raised text-teal',
  neutral: 'bg-raised text-warning-text',
};

function QuickStartCard({ q }: { q: QuickStart }) {
  return (
    <button
      type="button"
      aria-disabled="true"
      aria-describedby={`qs-${q.id}-reason`}
      onClick={(e) => e.preventDefault()}
      className="flex min-h-68 cursor-not-allowed items-center gap-12 rounded-lg border border-line-subtle bg-card px-14 py-12 text-left"
    >
      <span className={cx('flex h-38 w-38 shrink-0 items-center justify-center rounded-lg opacity-[var(--disabled-opacity)]', TONE[q.tone])}>
        <Icon name={q.icon} size={17} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-semibold text-fg opacity-[var(--disabled-opacity)]">{q.title}</span>
        <span className="text-label text-fg-3 opacity-[var(--disabled-opacity)]">{q.description}</span>
        <span id={`qs-${q.id}-reason`} className="text-label text-fg-2">
          {q.reason}
        </span>
      </span>
    </button>
  );
}

export function HomeScreen({ listOnly = false }: { listOnly?: boolean }) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [params, setParams] = useSearchParams();
  const go = useGo();
  const toEditor = () => go({ to: 'editor' });

  const openFromDisk = async () => {
    const r = await openProjectFromDialog();
    if (r?.ok) toEditor();
    else if (r) toast({ tone: 'error', title: 'The project could not be opened', detail: errorText(r.error) });
    setRefresh((n) => n + 1);
  };

  useEffect(() => {
    if (params.get('new') === '1') setCreating(true);
    if (params.get('open') === '1') void openFromDisk();
    if (params.has('new') || params.has('open')) setParams({}, { replace: true });
  }, [params]);

  return (
    <>
      <PageToolbar
        {...(listOnly ? { title: 'My Projects' } : {})}
        leading={
          <label className="flex h-30 w-420 items-center gap-8 rounded-md border border-line bg-panel px-10 text-fg-muted">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search projects by name"
              placeholder="Search projects by name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-body text-fg outline-none placeholder:text-fg-muted"
            />
          </label>
        }
        actions={
          <>
            <Button icon="open" onClick={() => void openFromDisk()}>
              Open Project
            </Button>
            <Button icon="aiStudio" variant="teal" disabledReason={AI}>
              Create with AI
            </Button>
            <Button icon="plus" variant="primary" onClick={() => setCreating(true)}>
              New Project
            </Button>
          </>
        }
      />
      <div className="flex-1 overflow-y-auto px-24 py-22">
        {listOnly ? null : (
          <section aria-labelledby="quick-start" className="mb-28">
            <h2 id="quick-start" className="sr-only">
              Quick start
            </h2>
            <div className="grid grid-cols-4 gap-12">
              {QUICK_STARTS.map((q) => (
                <QuickStartCard key={q.id} q={q} />
              ))}
            </div>
          </section>
        )}
        <section aria-labelledby="recent-projects">
          <h2 id="recent-projects" className="mb-12 text-h1 font-semibold">
            Recent projects
          </h2>
          <RecentProjects query={query} onOpened={toEditor} refreshKey={refresh} />
        </section>
      </div>
      {creating ? (
        <NewProjectDialog
          open={creating}
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            go({ to: 'editor' }, { state: LEAVE_OK }); // created: nothing is left to lose
          }}
        />
      ) : null}
    </>
  );
}
