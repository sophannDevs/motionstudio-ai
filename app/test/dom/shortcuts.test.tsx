// The renderer's shortcut dispatcher (DEV-057; REQ-04 AC2 and AC4; DEC-047 items 4 and 5). The screens are not
// switched to it yet, so these tests drive it directly; the editor's own keyboard tests still cover the screens.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { SHORTCUT_ACTIONS, type ActionId, type ShortcutActionDef } from '../../src/shared/shortcuts';
import { createShortcutDispatcher, useShortcuts, type ShortcutDispatcher, type ShortcutHandler } from '../../src/renderer/shortcuts';

let d: ShortcutDispatcher<ActionId>;
let detach: () => void;

beforeEach(() => {
  d = createShortcutDispatcher(SHORTCUT_ACTIONS);
  detach = d.attach(window);
});
afterEach(() => {
  detach();
  document.body.innerHTML = '';
});

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body;
}

describe('DEC-047: one dispatcher runs registered actions', () => {
  it('runs the bound action and prevents the default', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    const notPrevented = fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(split).toHaveBeenCalledTimes(1);
    expect(notPrevented).toBe(false);
  });

  it('does nothing for an action without a handler', () => {
    expect(fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' })).toBe(true);
  });

  it('passes the key on when a handler returns false, to an older handler first', () => {
    const older = vi.fn();
    const newer = vi.fn(() => false);
    d.register('timeline.split', older);
    d.register('timeline.split', newer);
    expect(fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' })).toBe(false);
    expect(newer).toHaveBeenCalledTimes(1);
    expect(older).toHaveBeenCalledTimes(1);
  });

  it('leaves the key alone when every handler returns false', () => {
    d.register('timeline.split', () => false);
    expect(fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' })).toBe(true);
  });

  it('stops running a handler once it is removed', () => {
    const split = vi.fn();
    const off = d.register('timeline.split', split);
    off();
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(split).not.toHaveBeenCalled();
  });

  it('ignores a key a local handler already handled', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    const body = mount('<div role="tree"><div role="treeitem" tabindex="0">Layer</div></div>');
    const item = body.querySelector('[role="treeitem"]')!;
    item.addEventListener('keydown', (e) => e.preventDefault());
    fireEvent.keyDown(item, { code: 'KeyS', key: 's' });
    expect(split).not.toHaveBeenCalled();
  });
});

describe('REQ-04 AC4: typing never triggers single-key shortcuts', () => {
  for (const html of ['<input />', '<textarea></textarea>', '<select><option>a</option></select>', '<div contenteditable="true"><span>text</span></div>']) {
    it(`in ${html.match(/<(\w+)/)![1]}`, () => {
      const split = vi.fn();
      d.register('timeline.split', split);
      const body = mount(html);
      const target = body.querySelector('span') ?? body.firstElementChild!;
      fireEvent.keyDown(target, { code: 'KeyS', key: 's' });
      expect(split).not.toHaveBeenCalled();
    });
  }

  it('still saves with Ctrl+S in a field, but leaves Ctrl+Z to the field', () => {
    const save = vi.fn();
    const undo = vi.fn();
    d.register('project.save', save);
    d.register('edit.undo', undo);
    const input = mount('<input />').querySelector('input')!;
    fireEvent.keyDown(input, { code: 'KeyS', key: 's', ctrlKey: true });
    fireEvent.keyDown(input, { code: 'KeyZ', key: 'z', ctrlKey: true });
    expect(save).toHaveBeenCalledTimes(1);
    expect(undo).not.toHaveBeenCalled();
  });

  it('ignores keys during IME composition', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's', isComposing: true });
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 'Process' });
    expect(split).not.toHaveBeenCalled();
  });
});

describe('DEC-047 item 4: an open modal dialog suspends every other scope', () => {
  it('does not split while a dialog button has focus (the Export dialog case)', () => {
    const split = vi.fn();
    const save = vi.fn();
    d.register('timeline.split', split);
    d.register('project.save', save);
    const button = mount('<dialog open aria-modal="true"><button>Export</button></dialog>').querySelector('button')!;
    fireEvent.keyDown(button, { code: 'KeyS', key: 's' });
    fireEvent.keyDown(button, { code: 'KeyS', key: 's', ctrlKey: true });
    expect(split).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('applies while focus has left the dialog too', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    mount('<dialog open aria-modal="true"><button>OK</button></dialog>');
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(split).not.toHaveBeenCalled();
  });

  it('works again once the dialog closes', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    const body = mount('<dialog aria-modal="true"><button>OK</button></dialog>');
    fireEvent.keyDown(body, { code: 'KeyS', key: 's' });
    expect(split).toHaveBeenCalledTimes(1);
  });
});

describe('DEC-047 item 4: focus scopes and the most specific scope first', () => {
  const table: Record<'canvasNudge' | 'editorStep' | 'dialogOk', ShortcutActionDef> = {
    canvasNudge: { label: 'Nudge', category: 'Edit', scope: 'canvas', defaults: ['KeyQ'] },
    editorStep: { label: 'Step', category: 'Playback', scope: 'editor', defaults: ['KeyQ'] },
    dialogOk: { label: 'OK', category: 'App', scope: 'dialog', defaults: ['KeyQ'] },
  };

  it('runs a canvas action only while focus is inside the canvas, and before the editor action', () => {
    const t = createShortcutDispatcher(table);
    const off = t.attach(window);
    const nudge = vi.fn();
    const step = vi.fn();
    t.register('canvasNudge', nudge);
    t.register('editorStep', step);
    const body = mount('<div data-shortcut-scope="canvas"><button>c</button></div><button id="out">o</button>');
    fireEvent.keyDown(body.querySelector('[data-shortcut-scope] button')!, { code: 'KeyQ', key: 'q' });
    expect(nudge).toHaveBeenCalledTimes(1);
    expect(step).not.toHaveBeenCalled();
    fireEvent.keyDown(body.querySelector('#out')!, { code: 'KeyQ', key: 'q' });
    expect(nudge).toHaveBeenCalledTimes(1);
    expect(step).toHaveBeenCalledTimes(1);
    off();
  });

  it('falls through to the editor action when the canvas handler passes', () => {
    const t = createShortcutDispatcher(table);
    const off = t.attach(window);
    const step = vi.fn();
    t.register('canvasNudge', () => false);
    t.register('editorStep', step);
    const body = mount('<div data-shortcut-scope="canvas"><button>c</button></div>');
    fireEvent.keyDown(body.querySelector('button')!, { code: 'KeyQ', key: 'q' });
    expect(step).toHaveBeenCalledTimes(1);
    off();
  });

  it('runs only dialog actions while a modal dialog is open', () => {
    const t = createShortcutDispatcher(table);
    const off = t.attach(window);
    const ok = vi.fn();
    const step = vi.fn();
    t.register('dialogOk', ok);
    t.register('editorStep', step);
    const body = mount('<dialog open aria-modal="true"><button>OK</button></dialog>');
    fireEvent.keyDown(body.querySelector('button')!, { code: 'KeyQ', key: 'q' });
    expect(ok).toHaveBeenCalledTimes(1);
    expect(step).not.toHaveBeenCalled();
    off();
  });
});

describe('DEC-047 item 3: a Khmer or Korean layout still matches the binding', () => {
  it('runs Split from the physical S key whatever character it types', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    for (const key of ['s', 'ស', 'ㄴ']) fireEvent.keyDown(document.body, { code: 'KeyS', key });
    expect(split).toHaveBeenCalledTimes(3);
  });

  it('runs a Ctrl binding from the physical key too, and leaves a typed character without a code alone', () => {
    const save = vi.fn();
    d.register('project.save', save);
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 'ស', ctrlKey: true });
    expect(save).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { code: '', key: 'ស', ctrlKey: true });
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe('run() keeps the limits of a key press (security review F1)', () => {
  const table = {
    'a.dialog': { label: 'Dialog action', category: 'App', scope: 'dialog', defaults: ['KeyQ'] },
    'a.canvas': { label: 'Canvas action', category: 'Edit', scope: 'canvas', defaults: ['KeyW'] },
    'a.global': { label: 'Global action', category: 'App', scope: 'global', defaults: ['KeyE'] },
  } satisfies Record<string, ShortcutActionDef>;
  let own: ShortcutDispatcher<keyof typeof table>;
  beforeEach(() => {
    own = createShortcutDispatcher(table as Record<keyof typeof table, ShortcutActionDef>);
  });

  it('runs a global action', () => {
    const run = vi.fn();
    own.register('a.global', run);
    expect(own.run('a.global', document.body)).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('never runs a dialog action from outside its dialog', () => {
    const run = vi.fn();
    own.register('a.dialog', run);
    expect(own.run('a.dialog', document.body)).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('refuses every action while a modal dialog is open, as a key press would', () => {
    const run = vi.fn();
    own.register('a.global', run);
    mount('<dialog open aria-modal="true"><button>Export</button></dialog>');
    expect(own.run('a.global', document.body)).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });

  it('runs a canvas action only when the target is inside the canvas', () => {
    const run = vi.fn();
    own.register('a.canvas', run);
    const body = mount('<div data-shortcut-scope="canvas"><button id="in">in</button></div><button id="out">out</button>');
    expect(own.run('a.canvas', body.querySelector('#out'))).toBe(false);
    expect(own.run('a.canvas', null)).toBe(false);
    expect(run).not.toHaveBeenCalled();
    expect(own.run('a.canvas', body.querySelector('#in'))).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });
});

describe('REQ-04 AC2: a rebinding takes effect at once', () => {
  it('splits with Ctrl+B and no longer with S, and the key text follows', () => {
    const split = vi.fn();
    d.register('timeline.split', split);
    expect(d.keyText('timeline.split')).toBe('S');
    d.setOverrides({ 'timeline.split': ['Mod+KeyB'] });
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(split).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { code: 'KeyB', key: 'b', ctrlKey: true });
    expect(split).toHaveBeenCalledTimes(1);
    expect(d.keyText('timeline.split')).toBe('Ctrl+B');
    expect(d.spokenKeys('timeline.split')).toBe('Control plus B');
  });

  it('shows no key text for an unbound action', () => {
    d.setOverrides({ 'keyframe.add': [] });
    expect(d.keyText('keyframe.add')).toBe('');
  });
});

describe('useShortcuts', () => {
  function Probe({ onSplit, dispatcher }: { onSplit: ShortcutHandler; dispatcher: ShortcutDispatcher<ActionId> }) {
    useShortcuts({ 'timeline.split': (e) => onSplit(e) }, dispatcher);
    return <p>probe</p>;
  }

  it('registers while mounted, runs the latest handler, and unregisters on unmount', () => {
    const first = vi.fn();
    const second = vi.fn();
    const view = render(<Probe onSplit={first} dispatcher={d} />);
    view.rerender(<Probe onSplit={second} dispatcher={d} />);
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    view.unmount();
    fireEvent.keyDown(document.body, { code: 'KeyS', key: 's' });
    expect(second).toHaveBeenCalledTimes(1);
  });
});
