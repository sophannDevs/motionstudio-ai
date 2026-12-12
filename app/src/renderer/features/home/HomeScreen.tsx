// SCR-01 Home, M0 foundation. Project creation, the recent-projects index and search arrive in M1
// (PROJ-01, PROJ-02); until then they are disabled with a reason. No demo projects are shown.
import { Button, EmptyState, Icon, Tooltip, type IconName } from '../../ui';
import { AppHeader } from '../../shell/AppHeader';
import { cx } from '../../ui/cx';

const M1 = 'Not available yet: project creation comes in the next milestone.';
const AI = 'Not part of the MVP: the AI Director is deferred.';

interface QuickStart {
  id: string;
  icon: IconName;
  title: string;
  description: string;
  reason: string;
  tone: 'accent' | 'teal' | 'neutral';
}

const QUICK_STARTS: QuickStart[] = [
  { id: 'workflow', icon: 'workflow', title: 'Start guided workflow', description: 'From new project to export', reason: M1, tone: 'accent' },
  { id: 'ai', icon: 'aiStudio', title: 'Create with AI', description: 'Prompt → storyboard → edit', reason: AI, tone: 'teal' },
  { id: 'script', icon: 'script', title: 'Create from script', description: 'Paste dialogue, map characters', reason: 'Not part of the MVP: script mode is deferred.', tone: 'accent' },
  { id: 'template', icon: 'templates', title: 'Start from a template', description: 'Lessons, stories, social', reason: 'Not available yet: templates come later (PROJ-06).', tone: 'neutral' },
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

export function HomeScreen() {
  return (
    <>
      <AppHeader
        leading={
          <Tooltip text="Search is not available until projects exist.">
            <label className="flex h-30 w-420 items-center gap-8 rounded-md border border-line bg-panel px-10 text-fg-muted">
              <Icon name="search" />
              <input
                type="search"
                readOnly
                aria-disabled="true"
                aria-label="Search projects by name"
                aria-description="Search is not available until projects exist."
                placeholder="Search projects by name"
                className="w-full cursor-not-allowed bg-transparent text-body text-fg outline-none placeholder:text-fg-muted"
              />
            </label>
          </Tooltip>
        }
        actions={
          <>
            <Button icon="open" disabledReason="Not available yet: opening projects comes in the next milestone.">
              Open Project
            </Button>
            <Button icon="aiStudio" variant="teal" disabledReason={AI}>
              Create with AI
            </Button>
            <Button icon="plus" variant="primary" disabledReason={M1}>
              New Project
            </Button>
          </>
        }
      />
      <div className="flex-1 overflow-y-auto px-24 py-22">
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
        <section aria-labelledby="recent-projects">
          <h2 id="recent-projects" className="mb-12 text-h1 font-semibold">
            Recent projects
          </h2>
          <EmptyState icon="projects" title="No projects yet">
            Projects you create or open will appear here. Creating and opening projects comes in the next milestone.
          </EmptyState>
        </section>
      </div>
    </>
  );
}
