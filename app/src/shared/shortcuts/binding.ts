// Shortcut bindings (DEC-047 items 3 and 6; ARC-26). A binding names a physical key, `KeyboardEvent.code`,
// so Khmer and Korean keyboard layouts still match (INTERACTION_SPEC §9). Pure TypeScript: main validates
// bindings with the same code, so nothing here touches the DOM.

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => `Key${c}`);
const DIGITS = [...'0123456789'].map((d) => `Digit${d}`);
const NUMPAD = [...[...'0123456789'].map((d) => `Numpad${d}`), 'NumpadAdd', 'NumpadSubtract', 'NumpadMultiply', 'NumpadDivide', 'NumpadDecimal', 'NumpadEnter'];
const F_KEYS = Array.from({ length: 12 }, (_, i) => `F${i + 1}`);
const NAMED = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete', 'Backspace', 'Enter', 'Escape', 'Tab', 'Space'];
const PUNCTUATION = ['Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Backquote', 'Comma', 'Period', 'Slash'];

/** The physical keys a binding may name (`KeyboardEvent.code` values). */
export const KEY_CODES: ReadonlySet<string> = new Set([...LETTERS, ...DIGITS, ...NUMPAD, ...F_KEYS, ...NAMED, ...PUNCTUATION]);

/** A binding as stored and compared: `[Mod+][Alt+][Shift+]<code>`, for example `Mod+Shift+KeyB`. `Mod` is Ctrl or Cmd. */
export type Binding = string;

/** At most 32 characters (security review, IPC_SPEC §7.8). The longest valid binding has 28. */
export const BINDING_MAX_CHARS = 32;

export interface Chord {
  readonly mod: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly code: string;
}

const MODIFIERS = ['Mod', 'Alt', 'Shift'] as const;

/** Parses a binding in the canonical form; returns null for anything else (wrong order, repeats, unknown key). */
export function parseBinding(text: string): Chord | null {
  if (text.length === 0 || text.length > BINDING_MAX_CHARS) return null;
  const parts = text.split('+');
  const code = parts.pop();
  if (code === undefined || !KEY_CODES.has(code)) return null;
  let next = 0;
  for (const part of parts) {
    const at = MODIFIERS.indexOf(part as (typeof MODIFIERS)[number], next);
    if (at < 0) return null;
    next = at + 1;
  }
  return { mod: parts.includes('Mod'), alt: parts.includes('Alt'), shift: parts.includes('Shift'), code };
}

export function formatBinding(chord: Chord): Binding {
  return [chord.mod ? 'Mod' : '', chord.alt ? 'Alt' : '', chord.shift ? 'Shift' : '', chord.code].filter(Boolean).join('+');
}

export const isBinding = (text: string): boolean => parseBinding(text) !== null;

/** The parts of a keyboard event the shortcuts read; structural, so no DOM type is needed here. */
export interface KeyLike {
  readonly code: string;
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
}

const SYMBOL_CODES: ReadonlyMap<string, string> = new Map([
  ['-', 'Minus'], ['_', 'Minus'], ['=', 'Equal'], ['+', 'Equal'], ['[', 'BracketLeft'], ['{', 'BracketLeft'],
  [']', 'BracketRight'], ['}', 'BracketRight'], ['\\', 'Backslash'], ['|', 'Backslash'], [';', 'Semicolon'],
  [':', 'Semicolon'], ["'", 'Quote'], ['"', 'Quote'], ['`', 'Backquote'], ['~', 'Backquote'], [',', 'Comma'],
  ['<', 'Comma'], ['.', 'Period'], ['>', 'Period'], ['/', 'Slash'], ['?', 'Slash'], [' ', 'Space'],
]);

/** The US-layout key for a `key` value: used only when an event carries no `code`, as synthetic events often do. */
function codeFromKey(key: string): string | null {
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  if (NAMED.includes(key) || F_KEYS.includes(key)) return key;
  return SYMBOL_CODES.get(key) ?? null;
}

/**
 * The chord a key event presses, or null for a modifier alone or a key no binding can name. The physical key
 * (`code`) wins over the typed character (`key`); `key` is read only when `code` is empty or "Unidentified".
 * `mac` is true on macOS: only Cmd counts as `Mod`, and Ctrl plus a key names no chord.
 */
export function chordFromKey(e: KeyLike, mac = false): Chord | null {
  const code = e.code === '' || e.code === 'Unidentified' ? codeFromKey(e.key) : KEY_CODES.has(e.code) ? e.code : null;
  if (code === null) return null;
  // macOS (DEV-034, INTERACTION_SPEC §9.1): `Mod` is Cmd only. Ctrl plus a key keeps its system meaning (Ctrl+K,
  // Ctrl+N and the others edit text), so it names no chord and no binding fires.
  if (mac && e.ctrlKey && !e.metaKey) return null;
  return { mod: mac ? e.metaKey : e.ctrlKey || e.metaKey, alt: e.altKey, shift: e.shiftKey, code };
}

const KEY_TEXT: ReadonlyMap<string, readonly [text: string, spoken: string]> = new Map([
  ['ArrowLeft', ['←', 'Left arrow']], ['ArrowRight', ['→', 'Right arrow']], ['ArrowUp', ['↑', 'Up arrow']],
  ['ArrowDown', ['↓', 'Down arrow']], ['PageUp', ['Page Up', 'Page Up']], ['PageDown', ['Page Down', 'Page Down']],
  ['Insert', ['Ins', 'Insert']], ['Delete', ['Del', 'Delete']], ['Escape', ['Esc', 'Escape']],
  ['Minus', ['−', 'Minus']], ['Equal', ['=', 'Equals']], ['BracketLeft', ['[', 'Left bracket']],
  ['BracketRight', [']', 'Right bracket']], ['Backslash', ['\\', 'Backslash']], ['Semicolon', [';', 'Semicolon']],
  ['Quote', ["'", 'Quote']], ['Backquote', ['`', 'Backquote']], ['Comma', [',', 'Comma']], ['Period', ['.', 'Period']],
  ['Slash', ['/', 'Slash']], ['NumpadAdd', ['Num +', 'Numpad plus']], ['NumpadSubtract', ['Num −', 'Numpad minus']],
  ['NumpadMultiply', ['Num *', 'Numpad times']], ['NumpadDivide', ['Num /', 'Numpad divide']],
  ['NumpadDecimal', ['Num .', 'Numpad decimal']], ['NumpadEnter', ['Num Enter', 'Numpad Enter']],
]);

function keyText(code: string): readonly [string, string] {
  const named = KEY_TEXT.get(code);
  if (named) return named;
  const short = code.replace(/^Key|^Digit/, '').replace(/^Numpad(\d)$/, 'Num $1');
  return [short, short.replace(/^Num /, 'Numpad ')];
}

/**
 * The key text Settings, the palette and tooltips show, in the design's form (`Ctrl+Shift+Z`). `Mod` reads
 * "Ctrl" until DEV-034 settles macOS (DEC-047 item 3). Returns '' for a string that is not a binding.
 */
export function bindingText(binding: Binding): string {
  const c = parseBinding(binding);
  if (!c) return '';
  return [c.mod ? 'Ctrl' : '', c.alt ? 'Alt' : '', c.shift ? 'Shift' : '', keyText(c.code)[0]].filter(Boolean).join('+');
}

/** One accessible name for a binding, for example "Control plus Shift plus Z" (DD-26). */
export function bindingSpoken(binding: Binding): string {
  const c = parseBinding(binding);
  if (!c) return '';
  return [c.mod ? 'Control' : '', c.alt ? 'Alt' : '', c.shift ? 'Shift' : '', keyText(c.code)[1]].filter(Boolean).join(' plus ');
}
