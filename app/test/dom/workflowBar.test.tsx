// The Workflow bar (SYS-08, SCR-15; DEV-055 component, DEV-056 behaviour). AC1: completion comes from project
// data (DQ-25 as approved, DEV-056 record Q3) and is shown with an icon and text. AC2: unavailable steps are
// disabled with a reason, and Back and Next skip them (DD-02).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { WorkflowBar as Bar, neighbourStep, type WorkflowStep } from '../../src/renderer/ui';
import { WORKFLOW_STEPS, WorkflowBar, workflowSteps } from '../../src/renderer/shell/WorkflowBar';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useTaskStore } from '../../src/renderer/state/taskStore';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, type BackgroundTask, type ProjectDocument } from '../../src/shared/schema';

const NOW = '2026-12-16T10:00:00.000Z';
const blank = () => newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
/** Completion reads only whether these maps are empty. */
const withEntities = (d: ProjectDocument, over: Partial<Record<'assets' | 'characters' | 'clips' | 'audioClips', number>>): ProjectDocument => {
  const e = { ...d.entities } as Record<string, Record<string, unknown>>;
  for (const [k, n] of Object.entries(over)) e[k] = Object.fromEntries(Array.from({ length: n }, (_, i) => [`${k}${i}`, {}]));
  return { ...d, entities: e } as unknown as ProjectDocument;
};
const done = (steps: WorkflowStep[]) => steps.filter((s) => s.done).map((s) => s.short);

const task = (over: Partial<BackgroundTask>): BackgroundTask => ({
  id: 't1',
  kind: 'export',
  name: 'Export · Demo',
  projectId: 'p1',
  resourceClass: 'gpu',
  status: 'done',
  progress: 1,
  pausable: false,
  createdAt: NOW,
  ...over,
});

beforeEach(() => {
  useProjectStore.getState().unload();
  useTaskStore.setState({ tasks: [], seq: -1 });
});

describe('completion from project data (SYS-08 AC1, DQ-25)', () => {
  it('nothing is done without a project', () => {
    expect(done(workflowSteps(null, true))).toEqual([]);
  });
  it('a new project has Create done only', () => {
    expect(done(workflowSteps(blank(), false))).toEqual(['Create']);
  });
  it('assets, characters and clips complete Import, Characters and Timeline; an export completes Export', () => {
    const d = withEntities(blank(), { assets: 2, characters: 1, clips: 1 });
    expect(done(workflowSteps(d, false))).toEqual(['Create', 'Import', 'Characters', 'Timeline']);
    expect(done(workflowSteps(withEntities(blank(), { audioClips: 1 }), true))).toEqual(['Create', 'Timeline', 'Export']);
  });
  it('Storyboard and Voices are unavailable with a reason; Prompt opens AI Studio (DD-32); Prompt and Preview have no completion rule', () => {
    const steps = workflowSteps(withEntities(blank(), { assets: 1, characters: 1, clips: 1 }), true);
    expect(steps.filter((s) => s.unavailable).map((s) => s.short)).toEqual(['Storyboard', 'Voices']);
    for (const s of steps.filter((x) => x.unavailable)) expect(s.unavailable!.length).toBeGreaterThan(10);
    expect(steps.find((s) => s.short === 'Prompt')!.href).toBe('/ai-studio');
    expect(steps.find((s) => s.short === 'Prompt')!.done).toBe(false);
    expect(steps.find((s) => s.short === 'Preview')!.done).toBe(false);
  });
  it('the bar marks Export done only for an export of the open project that finished', () => {
    useProjectStore.getState().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: blank(), revision: 0, availability: {} });
    render(
      <MemoryRouter>
        <WorkflowBar step={7} />
      </MemoryRouter>,
    );
    const exportStep = () => screen.getByRole('link', { name: /^Export/ });
    expect(exportStep().textContent).not.toMatch(/done/);
    act(() => useTaskStore.setState({ tasks: [task({ projectId: 'other' }), task({ id: 't2', status: 'failed' })], seq: 1 }));
    expect(exportStep().textContent).not.toMatch(/done/);
    act(() => useTaskStore.setState({ tasks: [task({})], seq: 2 }));
    expect(exportStep().textContent).toMatch(/\(done\)/);
  });
});

describe('the bar (SCR-15; SYS-08 AC1 and AC2)', () => {
  const steps = (overDone: number[] = []): WorkflowStep[] => workflowSteps(blank(), false).map((s, i) => ({ ...s, done: overDone.includes(i) }));
  const renderBar = (current: number, s = steps(), onGo = vi.fn()) => {
    render(<Bar steps={s} current={current} onGo={onGo} />);
    return { nav: screen.getByRole('navigation', { name: 'Project workflow' }), onGo };
  };

  it('is one nav with the label, nine steps and the current step marked', () => {
    const { nav } = renderBar(6);
    expect(nav.textContent).toMatch(/Workflow7\/9/);
    expect(within(nav).getAllByRole('listitem')).toHaveLength(9);
    const current = nav.querySelector('[aria-current="step"]')!;
    expect(current.textContent).toMatch(/Timeline · Edit timeline \(current step\)/);
  });
  it('shows a done step with a check icon and the word done, not colour alone', () => {
    const { nav } = renderBar(6, steps([0, 1]));
    const create = within(nav).getByRole('link', { name: /^Create/ });
    expect(create.textContent).toMatch(/\(done\)/);
    expect(create.querySelector('svg')).not.toBeNull();
    expect(within(nav).getByRole('link', { name: /^Characters/ }).querySelector('svg')).toBeNull();
  });
  it('disables an unavailable step with its reason, reachable by keyboard', () => {
    const { nav, onGo } = renderBar(6);
    const voices = within(nav).getByRole('link', { name: /^Voices/ });
    expect(voices.getAttribute('aria-disabled')).toBe('true');
    expect(voices.getAttribute('tabindex')).toBe('0');
    expect(voices.hasAttribute('href')).toBe(false);
    const tip = document.getElementById(voices.getAttribute('aria-describedby')!)!;
    expect(tip.textContent).toBe(WORKFLOW_STEPS[5]!.unavailable);
    fireEvent.click(voices);
    expect(onGo).not.toHaveBeenCalled();
  });
  it('Back and Next skip unavailable steps', () => {
    const { nav, onGo } = renderBar(2);
    fireEvent.click(within(nav).getByRole('link', { name: 'Next step: Animation prompt' }));
    expect(onGo).toHaveBeenLastCalledWith(3);
    fireEvent.click(within(nav).getByRole('link', { name: 'Back to Import assets' }));
    expect(onGo).toHaveBeenLastCalledWith(1);
  });
  it('from the Timeline, Back goes to the Prompt step, past Voices and Storyboard', () => {
    const { nav, onGo } = renderBar(6);
    fireEvent.click(within(nav).getByRole('link', { name: 'Back to Animation prompt' }));
    expect(onGo).toHaveBeenLastCalledWith(3);
  });
  it('hides Back at step 1 and Next at step 9', () => {
    renderBar(0);
    expect(screen.queryByRole('link', { name: /^Back to/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Next step: Import assets' })).toBeTruthy();
  });
  it('hides Next at step 9', () => {
    renderBar(8);
    expect(screen.queryByRole('link', { name: /^Next step/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to Preview' })).toBeTruthy();
  });
  it('a modified click is left to the browser', () => {
    const { nav, onGo } = renderBar(6);
    fireEvent.click(within(nav).getByRole('link', { name: /^Import/ }), { ctrlKey: true });
    expect(onGo).not.toHaveBeenCalled();
  });
  it('neighbourStep finds the nearest available step or -1', () => {
    const s = [{}, { unavailable: 'x' }, {}, { unavailable: 'y' }];
    expect(neighbourStep(s, 0, 1)).toBe(2);
    expect(neighbourStep(s, 2, -1)).toBe(0);
    expect(neighbourStep(s, 2, 1)).toBe(-1);
    expect(neighbourStep(s, 0, -1)).toBe(-1);
  });
});
