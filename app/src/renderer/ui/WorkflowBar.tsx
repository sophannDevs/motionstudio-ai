// The Workflow bar (SCR-15, CMP-01; SYS-08; DEV-055 component, DEV-056 behaviour). One 40 px `nav`: the label,
// the nine step pills joined by lines, Back and Next (SI:877; 15-workflowbar.png). A done step shows a check
// and the word "done" to screen readers, never colour alone; an unavailable step is disabled with its reason,
// which stays reachable by keyboard (DESIGN_SYSTEM §4, DS:267); Back and Next skip unavailable steps (DD-02,
// DQ-13). The component only renders: the caller says where each step goes and handles the click.
import { useEffect, useRef, type MouseEvent } from 'react';
import { cx } from './cx';
import { Icon } from './Icon';
import { Tooltip } from './Tooltip';

export interface WorkflowStep {
  /** Short name on the pill, "Import". */
  short: string;
  /** Full name, "Import assets". */
  full: string;
  description: string;
  /** The link's target, for the address shown on hover and for a new-window click; the click itself calls onGo. */
  href: string;
  done: boolean;
  /** When set, the step cannot be opened in this build, and this says why. */
  unavailable?: string;
}

export interface WorkflowBarProps {
  steps: readonly WorkflowStep[];
  /** Index of the current step (0-based). */
  current: number;
  onGo: (index: number) => void;
}

/** The nearest step before (dir -1) or after (dir 1) `from` that can be opened, or -1. */
export function neighbourStep(steps: readonly Pick<WorkflowStep, 'unavailable'>[], from: number, dir: -1 | 1): number {
  for (let i = from + dir; i >= 0 && i < steps.length; i += dir) if (!steps[i]!.unavailable) return i;
  return -1;
}

const LINK = 'flex h-28 shrink-0 items-center gap-6 whitespace-nowrap rounded-md px-10 text-label';

export function WorkflowBar({ steps, current, onGo }: WorkflowBarProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const prev = neighbourStep(steps, current, -1);
  const next = neighbourStep(steps, current, 1);
  const go = (i: number) => (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onGo(i);
  };

  // The current step is in view at 1280 px; the list scrolls with its scrollbar hidden (SCR-15, states to add). The
  // list's padding keeps the focus ring inside its scroll box.
  useEffect(() => {
    listRef.current?.querySelector('[aria-current="step"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [current]);

  return (
    <nav aria-label="Project workflow" data-component="WorkflowBar" className="flex min-h-40 shrink-0 items-center gap-10 border-b border-line-subtle bg-panel px-14 text-label text-fg">
      <span className="flex shrink-0 items-center gap-6 whitespace-nowrap text-fg-3">
        <Icon name="workflow" size={14} />
        <b className="font-semibold text-fg">Workflow</b>
        <span>
          {current + 1}/{steps.length}
        </span>
      </span>
      <ol
        ref={listRef}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto p-4 [scrollbar-width:none]"
        onFocus={(e) => (e.target as HTMLElement).scrollIntoView?.({ block: 'nearest', inline: 'nearest' })}
      >
        {steps.map((s, i) => {
          const cur = i === current;
          const title = `Step ${i + 1}: ${s.full} — ${s.unavailable ?? s.description}`;
          const state = [cur ? 'current step' : null, s.done ? 'done' : null, s.unavailable ? 'unavailable' : null].filter(Boolean).join(', ');
          const sr = (s.full !== s.short ? ` · ${s.full}` : '') + (state ? ` (${state})` : '');
          const pill = cx(
            'relative flex h-28 items-center gap-5 whitespace-nowrap rounded-full border pl-4 pr-8 no-underline',
            cur ? 'border-accent bg-selected font-semibold text-fg' : 'border-transparent font-medium',
            !cur && (s.done ? 'text-fg-2' : 'text-fg-muted'),
            s.unavailable ? 'cursor-not-allowed opacity-[var(--disabled-opacity)]' : !cur && 'hover:bg-raised hover:text-fg',
          );
          const dot = (
            <span
              aria-hidden="true"
              className={cx(
                'flex h-18 w-18 flex-none items-center justify-center rounded-full text-[10.5px] font-bold',
                cur ? 'bg-accent text-fg' : s.done ? 'bg-raised text-success-text' : 'bg-raised text-fg-3',
              )}
            >
              {s.done ? <Icon name="success" size={12} /> : i + 1}
            </span>
          );
          const body = (
            <>
              {dot}
              <span>{s.short}</span>
              <span className="sr-only">{sr}</span>
            </>
          );
          return (
            <li key={s.short} className="flex items-center">
              {s.unavailable ? (
                // The reason is the tooltip, which also describes the link (aria-describedby); no native title, so one tip shows.
                <Tooltip text={s.unavailable}>
                  <a role="link" aria-disabled="true" tabIndex={0} className={pill}>
                    {body}
                  </a>
                </Tooltip>
              ) : (
                <a href={`#${s.href}`} aria-current={cur ? 'step' : undefined} title={title} onClick={go(i)} className={pill}>
                  {body}
                </a>
              )}
              {i < steps.length - 1 ? <span aria-hidden="true" className="mx-1 h-1 w-8 flex-none bg-line-strong" /> : null}
            </li>
          );
        })}
      </ol>
      {prev >= 0 ? (
        <a
          href={`#${steps[prev]!.href}`}
          onClick={go(prev)}
          aria-label={`Back to ${steps[prev]!.full}`}
          title={`Back to ${steps[prev]!.full}`}
          className={cx(LINK, 'border border-line-strong bg-raised text-fg hover:bg-selected')}
        >
          <Icon name="chevronLeft" size={13} />
          Back
        </a>
      ) : null}
      {next >= 0 ? (
        <a
          href={`#${steps[next]!.href}`}
          onClick={go(next)}
          aria-label={`Next step: ${steps[next]!.full}`}
          title={`Next step: ${steps[next]!.full}`}
          className={cx(LINK, 'bg-accent px-12 font-semibold text-fg hover:bg-accent-ui')}
        >
          Next: {steps[next]!.short}
          <Icon name="chevronLeft" size={13} className="rotate-180" />
        </a>
      ) : null}
    </nav>
  );
}
