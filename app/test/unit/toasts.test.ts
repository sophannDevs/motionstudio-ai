// Notifications (SYS-04; REQ-06 AC1, AC2, AC4; DEV-058): durations from the toast alone, one toast at a time
// with errors kept apart, history entries with stable IDs, and the selection each entry restores.
import { beforeEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, type OpenedProject } from '../../src/shared/schema';
import { renameLayer } from '../../src/shared/commands';
import { MERGE_WINDOW_MS, createProjectStore, type SelectionPort } from '../../src/renderer/state/projectStore';
import { MAX_WAITING_ERRORS, TOAST_ACTION_MS, TOAST_PLAIN_MS, toast, toastDuration, useToastStore } from '../../src/renderer/state/toastStore';
import { captureSelection, registerSelectionScope, restoreSelection } from '../../src/renderer/state/selectionScopes';

describe('toast durations (REQ-06 AC2; DD-28)', () => {
  it('2.6 s plain, 5 s with an action or Undo, errors stay until dismissed', () => {
    expect(TOAST_PLAIN_MS).toBe(2600);
    expect(TOAST_ACTION_MS).toBe(5000);
    for (const tone of ['info', 'success', 'warning'] as const) {
      expect(toastDuration({ tone })).toBe(2600);
      expect(toastDuration({ tone, undo: 1 })).toBe(5000);
      expect(toastDuration({ tone, action: { label: 'Open', run: () => undefined } })).toBe(5000);
    }
    expect(toastDuration({ tone: 'error' })).toBeNull();
    expect(toastDuration({ tone: 'error', action: { label: 'Retry', run: () => undefined } })).toBeNull();
  });
});

describe('one toast at a time (DD-28; owner answer Q2)', () => {
  beforeEach(() => useToastStore.getState().clear());
  const titles = () => useToastStore.getState().toasts.map((t) => t.title);

  it('a new toast replaces the one shown', () => {
    toast({ tone: 'info', title: 'a' });
    toast({ tone: 'success', title: 'b' });
    expect(titles()).toEqual(['b']);
  });

  it('an error stays but never holds back the other toasts; later errors wait for it', () => {
    const e1 = toast({ tone: 'error', title: 'e1' });
    toast({ tone: 'info', title: 'a' });
    toast({ tone: 'error', title: 'e2' });
    toast({ tone: 'success', title: 'b' });
    expect(titles()).toEqual(['e1', 'b']);
    useToastStore.getState().dismiss(e1);
    expect(titles()).toEqual(['e2', 'b']);
  });

  it(`keeps at most ${MAX_WAITING_ERRORS} errors waiting, dropping the oldest waiting one, never the one shown`, () => {
    for (let i = 0; i < MAX_WAITING_ERRORS + 4; i++) toast({ tone: 'error', title: `e${i}` });
    expect(useToastStore.getState().errors).toHaveLength(MAX_WAITING_ERRORS + 1);
    // The error on screen is never dropped; the oldest waiting ones are.
    expect(titles()).toEqual(['e0']);
    expect(useToastStore.getState().errors.map((t) => t.title)).toEqual(['e0', 'e4', 'e5', 'e6', 'e7', 'e8']);
  });
});

describe('history entries and selection (REQ-06 AC4; DEC-049)', () => {
  function setup(now?: () => number) {
    let shown: unknown = 'A';
    const port: SelectionPort = { capture: () => ({ s: shown }), restore: (snap) => (shown = (snap as { s: unknown } | undefined)?.s) };
    const store = createProjectStore(now, port);
    const document = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
    store.getState().load({ projectId: 'p', session: 's', displayName: 'T', document, revision: 1, availability: {} } as unknown as OpenedProject);
    return { store, s: () => store.getState(), select: (v: unknown) => (shown = v), shown: () => shown };
  }

  it('gives every entry its own ID; a merged step keeps the first ID', () => {
    let t = 0;
    const { s } = setup(() => t);
    s().apply('Rename', renameLayer('cam', 'One'), { mergeKey: 'n' });
    const first = s().past.at(-1)!.id;
    t += 100;
    s().apply('Rename', renameLayer('cam', 'Two'), { mergeKey: 'n' });
    expect(s().past).toHaveLength(1);
    expect(s().past.at(-1)!.id).toBe(first);
    t += MERGE_WINDOW_MS + 1;
    s().apply('Rename', renameLayer('cam', 'Three'), { mergeKey: 'n' });
    expect(s().past.map((e) => e.id)).toEqual([first, first + 1]);
  });

  it('Undo restores the selection the command started from; Redo the one shown when Undo ran', () => {
    const { s, select, shown } = setup();
    select('before');
    s().apply('Rename', renameLayer('cam', 'One'));
    select('after');
    s().undo();
    expect(shown()).toBe('before');
    select('elsewhere');
    s().redo();
    expect(shown()).toBe('after');
  });

  it('a gesture captures the selection when it begins', () => {
    const { s, select, shown } = setup();
    select('at start');
    s().begin('Drag');
    select('moved');
    s().preview(renameLayer('cam', 'Dragged'));
    s().commit();
    s().undo();
    expect(shown()).toBe('at start');
  });
});

describe('selection scopes', () => {
  it('captures every registered scope and skips scopes not shown when restoring', () => {
    let a = 1;
    let b = 'x';
    const offA = registerSelectionScope('test-a', { capture: () => a, restore: (v) => (a = v as number) });
    const offB = registerSelectionScope('test-b', { capture: () => b, restore: (v) => (b = v as string) });
    const snap = captureSelection();
    a = 2;
    b = 'y';
    offB();
    restoreSelection(snap);
    expect([a, b]).toEqual([1, 'y']);
    offA();
    expect(Object.keys(captureSelection())).not.toContain('test-a');
  });
});

describe('one notification system (REQ-06 AC1)', () => {
  const root = join(__dirname, '../../src/renderer');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
    });
  const sources = files(root).map((p) => ({ p: relative(root, p).split('\\').join('/'), text: readFileSync(p, 'utf8') }));

  it('only the toast host reads the toast list', () => {
    const readers = sources.filter((f) => f.p !== 'state/toastStore.ts' && /useToastStore\(/.test(f.text)).map((f) => f.p);
    expect(readers).toEqual(['ui/ToastHost.tsx']);
  });

  it('no caller sets a duration, and no screen has its own notification region', () => {
    expect(sources.filter((f) => /\btimeout:\s/.test(f.text) && /toast\(/.test(f.text)).map((f) => f.p)).toEqual([]);
    expect(sources.filter((f) => f.p !== 'ui/ToastHost.tsx' && /aria-label="Notifications"/.test(f.text)).map((f) => f.p)).toEqual([]);
  });
});
