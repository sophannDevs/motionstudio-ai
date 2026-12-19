// Shortcut registry rules (DEV-057; REQ-04, SYS-03; DEC-047, DD-23, DD-24, DD-26). Pure functions only; the
// dispatcher's DOM behaviour is in test/dom/shortcuts.test.tsx.
import { describe, expect, it } from 'vitest';
import {
  ACTION_IDS,
  MAX_BINDINGS_PER_ACTION,
  SHORTCUT_ACTIONS,
  bindingSpoken,
  bindingText,
  checkOverrides,
  chordFromKey,
  conflictsWith,
  effectiveBindings,
  formatBinding,
  isBinding,
  isReservedBinding,
  parseBinding,
  scopesOverlap,
  shortcutOverridesSchema,
  type KeyLike,
  type ShortcutActionDef,
} from '../../src/shared/shortcuts';

const key = (over: Partial<KeyLike>): KeyLike => ({ code: '', key: '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...over });
const schema = shortcutOverridesSchema(ACTION_IDS);

describe('DEC-047 item 3: bindings name physical keys in a fixed modifier order', () => {
  it('accepts the canonical form and refuses any other', () => {
    for (const b of ['KeyS', 'Mod+KeyB', 'Mod+Shift+KeyZ', 'Alt+Shift+ArrowLeft', 'Mod+Alt+Shift+NumpadSubtract', 'F2', 'Space']) {
      expect(isBinding(b), b).toBe(true);
      expect(formatBinding(parseBinding(b)!)).toBe(b);
    }
    for (const b of ['', 'S', 'Ctrl+KeyB', 'Shift+Mod+KeyZ', 'Mod+Mod+KeyB', 'Mod+', 'Mod+IntlBackslash', 'Mod+Shift+Alt+KeyA', 'KeyS+Mod']) {
      expect(isBinding(b), b).toBe(false);
    }
  });

  it('refuses bindings over 32 characters', () => {
    expect('Mod+Alt+Shift+NumpadSubtract'.length).toBeLessThanOrEqual(32);
    expect(isBinding(`Mod+${'X'.repeat(29)}`)).toBe(false);
  });

  it('reads the physical key, so a Khmer or Korean layout still matches', () => {
    // On a Khmer layout the K key types "ក"; on a Korean layout it types "ㅏ". The code stays KeyK.
    expect(formatBinding(chordFromKey(key({ code: 'KeyK', key: 'ក' }))!)).toBe('KeyK');
    expect(formatBinding(chordFromKey(key({ code: 'KeyB', key: 'ㅠ', ctrlKey: true }))!)).toBe('Mod+KeyB');
  });

  it('treats Ctrl and Cmd alike off macOS', () => {
    expect(formatBinding(chordFromKey(key({ code: 'KeyS', key: 's', metaKey: true }))!)).toBe('Mod+KeyS');
    expect(formatBinding(chordFromKey(key({ code: 'KeyS', key: 's', ctrlKey: true }))!)).toBe('Mod+KeyS');
  });

  it('on macOS, Mod is Cmd only, and Ctrl plus a key names no chord (DEV-034)', () => {
    expect(formatBinding(chordFromKey(key({ code: 'KeyS', key: 's', metaKey: true }), true)!)).toBe('Mod+KeyS');
    expect(chordFromKey(key({ code: 'KeyS', key: 's', ctrlKey: true }), true)).toBeNull();
    expect(chordFromKey(key({ code: 'KeyK', key: 'k', ctrlKey: true }), true)).toBeNull();
    // A plain key and the Option shuttle keys are unchanged.
    expect(formatBinding(chordFromKey(key({ code: 'KeyK', key: 'k' }), true)!)).toBe('KeyK');
    expect(formatBinding(chordFromKey(key({ code: 'KeyL', key: 'l', altKey: true }), true)!)).toBe('Alt+KeyL');
  });

  it('falls back to the US key for events without a code, as synthetic events often are', () => {
    expect(formatBinding(chordFromKey(key({ key: 'k' }))!)).toBe('KeyK');
    expect(formatBinding(chordFromKey(key({ key: '+' }))!)).toBe('Equal');
    expect(formatBinding(chordFromKey(key({ key: ' ' }))!)).toBe('Space');
    expect(formatBinding(chordFromKey(key({ key: 'ArrowLeft', altKey: true, shiftKey: true }))!)).toBe('Alt+Shift+ArrowLeft');
    expect(formatBinding(chordFromKey(key({ code: 'Unidentified', key: ']' }))!)).toBe('BracketRight');
  });

  it('ignores a modifier alone and keys no binding can name', () => {
    expect(chordFromKey(key({ code: 'ShiftLeft', key: 'Shift', shiftKey: true }))).toBeNull();
    expect(chordFromKey(key({ code: 'IntlBackslash', key: '\\' }))).toBeNull();
    expect(chordFromKey(key({ key: 'ក' }))).toBeNull();
  });
});

describe('REQ-04 AC1: key text is the same wherever it is shown', () => {
  it('writes bindings in the design form', () => {
    expect(bindingText('Mod+Shift+KeyZ')).toBe('Ctrl+Shift+Z');
    expect(bindingText('Mod+KeyB')).toBe('Ctrl+B');
    expect(bindingText('ArrowLeft')).toBe('←');
    expect(bindingText('Delete')).toBe('Del');
    expect(bindingText('Mod+Comma')).toBe('Ctrl+,');
    expect(bindingText('Minus')).toBe('−');
    expect(bindingText('not a binding')).toBe('');
  });

  it('DD-26: gives each binding one accessible name', () => {
    expect(bindingSpoken('Mod+Shift+KeyZ')).toBe('Control plus Shift plus Z');
    expect(bindingSpoken('Alt+ArrowRight')).toBe('Alt plus Right arrow');
    expect(bindingSpoken('BracketLeft')).toBe('Left bracket');
  });
});

describe('the action table', () => {
  const entries = Object.entries(SHORTCUT_ACTIONS) as [string, ShortcutActionDef][];

  it('has valid defaults, at most two per action', () => {
    for (const [id, def] of entries) {
      expect(def.defaults.length, id).toBeGreaterThan(0);
      expect(def.defaults.length, id).toBeLessThanOrEqual(MAX_BINDINGS_PER_ACTION);
      for (const b of def.defaults) expect(isBinding(b), `${id}: ${b}`).toBe(true);
    }
  });

  it('DEC-047 item 4: has no conflicting defaults', () => {
    expect(checkOverrides(SHORTCUT_ACTIONS, {})).toEqual([]);
  });

  it('DD-23: gives reserved keys only to fixed actions', () => {
    for (const [id, def] of entries) {
      if (!def.fixed) for (const b of def.defaults) expect(isReservedBinding(b), `${id}: ${b}`).toBe(false);
    }
  });

  it('DD-24: lists no AI Director or voice action', () => {
    for (const [id, def] of entries) expect(`${id} ${def.label}`).not.toMatch(/\bai\b|director|voice/i);
  });

  it('keeps the bindings the app has today', () => {
    const b = effectiveBindings(SHORTCUT_ACTIONS, {});
    expect(b['timeline.split']).toEqual(['KeyS']);
    expect(b['keyframe.add']).toEqual(['KeyK']);
    expect(b['playback.loop']).toEqual(['KeyL']);
    expect(b['layer.lock']).toEqual(['Shift+KeyL']);
    expect(b['playback.shuttleForward']).toEqual(['Alt+KeyL']);
    expect(b['playback.shuttleBack']).toEqual(['Alt+KeyJ']);
    expect(b['edit.redo']).toEqual(['Mod+Shift+KeyZ', 'Mod+KeyY']);
    expect(b['project.export']).toEqual(['Mod+KeyE']);
  });
});

describe('DEC-047 item 4 (owner, D1): conflicts in the same or a nested scope', () => {
  it('overlaps a scope with itself, its ancestors and its descendants, not its siblings', () => {
    expect(scopesOverlap('editor', 'editor')).toBe(true);
    expect(scopesOverlap('global', 'canvas')).toBe(true);
    expect(scopesOverlap('timeline', 'editor')).toBe(true);
    expect(scopesOverlap('editor', 'preview')).toBe(false);
    expect(scopesOverlap('canvas', 'timeline')).toBe(false);
    expect(scopesOverlap('dialog', 'global')).toBe(false);
  });

  it('REQ-04 AC3: finds the action a key is already used by, in the same scope', () => {
    const b = effectiveBindings(SHORTCUT_ACTIONS, {});
    expect(conflictsWith(SHORTCUT_ACTIONS, b, 'timeline.split', 'KeyK')).toEqual(['keyframe.add']);
  });

  it('finds a conflict with a containing scope', () => {
    const b = effectiveBindings(SHORTCUT_ACTIONS, {});
    // Space plays everywhere (global); the editor's Split may not take it.
    expect(conflictsWith(SHORTCUT_ACTIONS, b, 'timeline.split', 'Space')).toEqual(['playback.toggle']);
  });

  it('lets sibling scopes share a key', () => {
    const b = effectiveBindings(SHORTCUT_ACTIONS, {});
    // M mutes in Preview; the editor's Split may take M.
    expect(conflictsWith(SHORTCUT_ACTIONS, b, 'timeline.split', 'KeyM')).toEqual([]);
  });
});

describe('DD-23: reserved bindings', () => {
  it('reserves Esc, Tab, reload, developer tools, quit, clipboard, select-all, undo and Ctrl+Alt', () => {
    for (const b of ['Escape', 'Shift+Tab', 'Mod+KeyR', 'Mod+Shift+KeyR', 'Mod+Shift+KeyI', 'Mod+KeyQ', 'Mod+KeyW', 'Alt+F4', 'Mod+KeyC', 'Mod+KeyV', 'Mod+KeyX', 'Mod+KeyA', 'Mod+KeyZ', 'Mod+Shift+KeyZ', 'Mod+KeyY', 'Mod+Alt+KeyB', 'Mod+Alt+KeyI']) {
      expect(isReservedBinding(b), b).toBe(true);
    }
  });

  it('leaves ordinary keys free, including the scenario binding Ctrl+B', () => {
    for (const b of ['Mod+KeyB', 'KeyS', 'F5', 'F12', 'Alt+KeyR', 'Shift+KeyZ']) expect(isReservedBinding(b), b).toBe(false);
  });
});

describe('DEC-023 note: saved overrides', () => {
  it('REQ-04 AC2: rebinding Split to Ctrl+B replaces S', () => {
    const o = { 'timeline.split': ['Mod+KeyB'] } as const;
    expect(schema.safeParse(o).success).toBe(true);
    expect(checkOverrides(SHORTCUT_ACTIONS, o)).toEqual([]);
    expect(effectiveBindings(SHORTCUT_ACTIONS, o)['timeline.split']).toEqual(['Mod+KeyB']);
  });

  it('unbinds with an empty list, and fixed actions keep their defaults', () => {
    const b = effectiveBindings(SHORTCUT_ACTIONS, { 'keyframe.add': [], 'edit.undo': ['Mod+KeyU'] });
    expect(b['keyframe.add']).toEqual([]);
    expect(b['edit.undo']).toEqual(['Mod+KeyZ']);
  });

  it('refuses unknown actions, too many bindings and malformed bindings', () => {
    expect(schema.safeParse({ 'ai.director': ['Mod+KeyJ'] }).success).toBe(false);
    expect(schema.safeParse({ constructor: ['KeyS'] }).success).toBe(false);
    expect(schema.safeParse({ 'timeline.split': ['KeyS', 'Mod+KeyB', 'Alt+KeyS'] }).success).toBe(false);
    expect(schema.safeParse({ 'timeline.split': ['Ctrl+B'] }).success).toBe(false);
    expect(schema.safeParse({ 'timeline.split': [`Mod+${'X'.repeat(29)}`] }).success).toBe(false);
  });

  it('never lets a __proto__ key through (zod drops it; SR-14 refuses it on the raw input)', () => {
    const r = schema.safeParse(JSON.parse('{"__proto__": ["KeyS"], "timeline.split": ["KeyB"]}'));
    expect(r.success).toBe(true);
    expect(r.success && Object.keys(r.data)).toEqual(['timeline.split']);
    expect(r.success && Object.hasOwn(r.data, '__proto__')).toBe(false);
  });

  it('reports fixed, reserved, repeated and conflicting overrides', () => {
    expect(checkOverrides(SHORTCUT_ACTIONS, { 'edit.undo': ['Mod+KeyU'] })).toEqual([{ kind: 'fixed', actionId: 'edit.undo' }]);
    expect(checkOverrides(SHORTCUT_ACTIONS, { 'timeline.split': ['Mod+KeyR'] })).toEqual([{ kind: 'reserved', actionId: 'timeline.split', binding: 'Mod+KeyR' }]);
    expect(checkOverrides(SHORTCUT_ACTIONS, { 'timeline.split': ['KeyB', 'KeyB'] })).toEqual([{ kind: 'repeated', actionId: 'timeline.split', binding: 'KeyB' }]);
    expect(checkOverrides(SHORTCUT_ACTIONS, { 'timeline.split': ['KeyK'] })).toEqual([
      { kind: 'conflict', binding: 'KeyK', actionIds: ['timeline.split', 'keyframe.add'] },
    ]);
  });

  it('accepts Replace: the other action gives up the key', () => {
    expect(checkOverrides(SHORTCUT_ACTIONS, { 'timeline.split': ['KeyK'], 'keyframe.add': [] })).toEqual([]);
  });
});
