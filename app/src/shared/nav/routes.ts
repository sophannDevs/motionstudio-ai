// Typed routes (SYS-02, REQ-05; DEV-056, Decision A; moved to shared/nav by DEV-111). Every in-app destination is built here, so a link that
// names a tab or an item opens exactly there, and a path from outside (a reload, a task's fix link) is checked
// against the same list before it is used. Paths are hash-router paths: no origin, no file path. This module
// imports nothing from the UI, so main-side tests can use it.
export const LIBRARY_TABS = ['assets', 'motion', 'templates'] as const;
export type LibraryTab = (typeof LIBRARY_TABS)[number];

/** Character Studio's tabs (SCR-04, DD-20); CharacterStudio's tab bar lists the same IDs. */
export const CHARACTER_TAB_IDS = ['overview', 'cutout', 'parts', 'rigging', 'expressions'] as const;
export type CharacterTabId = (typeof CHARACTER_TAB_IDS)[number];

/** The Models screen's tabs (SCR-12, `/models/:tab`). Only the Task center is built in the MVP (MR-03, DEV-111). */
export const MODEL_TAB_IDS = ['models', 'processing', 'tasks'] as const;
export type ModelTabId = (typeof MODEL_TAB_IDS)[number];

/** Screens that are listed but not built: they open the "not available" page (REQ-04 AC1). */
export type UnbuiltScreenId = 'ai-studio' | 'voice';
const UNBUILT: readonly UnbuiltScreenId[] = ['ai-studio', 'voice'];

export type Route =
  | { to: 'home'; open?: true; create?: true }
  | { to: 'projects' }
  /** `template` is a template's reference, not a path (IPC-62). */
  | { to: 'library'; tab?: LibraryTab; asset?: string; template?: string }
  | { to: 'characters'; id?: string; tab?: CharacterTabId }
  | { to: 'editor'; export?: true }
  | { to: 'preview' }
  | { to: 'settings'; section?: string }
  | { to: 'exportManager'; task?: string }
  | { to: 'models'; tab: ModelTabId; task?: string }
  | { to: 'screen'; id: UnbuiltScreenId };

const ID_CHARS = /^[A-Za-z0-9_-]{1,64}$/;
/** Entity IDs index plain objects, so names that an object inherits (`constructor`, `__proto__`) are refused. */
const ID = { test: (s: string) => ID_CHARS.test(s) && !(s in Object.prototype) };
const SECTION = /^[a-z][a-z0-9-]{0,31}$/;
const enc = encodeURIComponent;

function query(pairs: [string, string | undefined][]): string {
  const p = pairs.filter((x): x is [string, string] => x[1] !== undefined);
  return p.length === 0 ? '' : '?' + p.map(([k, v]) => `${k}=${enc(v)}`).join('&');
}

/** The path for a route, for `navigate()`, `<Link to>` and the stored history. */
export function href(r: Route): string {
  switch (r.to) {
    case 'home':
      return '/home' + query([['open', r.open ? '1' : undefined], ['new', r.create ? '1' : undefined]]);
    case 'projects':
      return '/projects';
    case 'library':
      return '/library' + query([['tab', r.tab === 'assets' ? undefined : r.tab], ['asset', r.asset], ['template', r.template]]);
    case 'characters':
      if (!r.id) return '/characters';
      return `/characters/${enc(r.id)}` + (r.tab ? `/${r.tab}` : '');
    case 'editor':
      return '/editor' + query([['export', r.export ? '1' : undefined]]);
    case 'preview':
      return '/preview';
    case 'settings':
      return r.section ? `/settings/${enc(r.section)}` : '/settings';
    case 'exportManager':
      return '/export/manager' + query([['task', r.task]]);
    case 'models':
      return `/models/${r.tab}` + query([['task', r.task]]);
    case 'screen':
      return `/${r.id}`;
  }
}

/** A query string's first value per key, as URLSearchParams reads it ('+' is a space); shared code has no DOM types. */
function queryParams(text: string): { get: (k: string) => string | null; has: (k: string) => boolean } {
  const map = new Map<string, string>();
  for (const pair of text.split('&')) {
    if (!pair) continue;
    const i = pair.indexOf('=');
    const dec = (v: string) => decodeURIComponent(v.replace(/\+/g, ' '));
    const k = dec(i < 0 ? pair : pair.slice(0, i));
    if (!map.has(k)) map.set(k, dec(i < 0 ? '' : pair.slice(i + 1)));
  }
  return { get: (k) => map.get(k) ?? null, has: (k) => map.has(k) };
}

/**
 * The route a path names, or null when it names none of the app's routes. Unknown query keys are ignored;
 * a malformed value (an ID with other characters, an unknown tab) makes the whole path unknown.
 */
export function parseRoute(path: string): Route | null {
  if (typeof path !== 'string' || path.length > 512 || !path.startsWith('/') || path.startsWith('//')) return null;
  const q = path.indexOf('?');
  const pathname = q < 0 ? path : path.slice(0, q);
  let params: ReturnType<typeof queryParams>;
  let parts: string[];
  try {
    params = queryParams(q < 0 ? '' : path.slice(q + 1));
    parts = pathname
      .split('/')
      .filter(Boolean)
      .map((s) => decodeURIComponent(s));
  } catch {
    return null;
  }
  const flag = (k: string) => params.get(k) === '1' || undefined;
  const [a, b, c, ...rest] = parts;
  if (rest.length > 0) return null;
  if (a === undefined || a === 'home') {
    if (b !== undefined) return null;
    return { to: 'home', ...(flag('open') ? { open: true } : {}), ...(flag('new') ? { create: true } : {}) } as Route;
  }
  if (b === undefined && a === 'projects') return { to: 'projects' };
  if (b === undefined && a === 'preview') return { to: 'preview' };
  if (b === undefined && a === 'editor') return flag('export') ? { to: 'editor', export: true } : { to: 'editor' };
  if (b === undefined && a === 'library') {
    const tab = params.get('tab');
    const asset = params.get('asset');
    const template = params.get('template');
    if (tab !== null && !(LIBRARY_TABS as readonly string[]).includes(tab)) return null;
    if ((asset !== null && !ID.test(asset)) || (template !== null && !ID.test(template))) return null;
    return { to: 'library', ...(tab === null || tab === 'assets' ? {} : { tab: tab as LibraryTab }), ...(asset ? { asset } : {}), ...(template ? { template } : {}) };
  }
  // The sidebar's Templates item opens the Library on its Templates tab (SCR-03; DEV-231).
  if (b === undefined && a === 'templates') return { to: 'library', tab: 'templates' };
  if (a === 'characters') {
    if (b === undefined) return { to: 'characters' };
    if (!ID.test(b)) return null;
    if (c === undefined) return { to: 'characters', id: b };
    if (!(CHARACTER_TAB_IDS as readonly string[]).includes(c)) return null;
    return { to: 'characters', id: b, tab: c as CharacterTabId };
  }
  if (a === 'settings' && c === undefined) {
    if (b === undefined) return { to: 'settings' };
    return SECTION.test(b) ? { to: 'settings', section: b } : null;
  }
  if (a === 'export' && c === undefined && (b === undefined || b === 'manager')) {
    const task = params.get('task');
    if (task !== null && !ID.test(task)) return null;
    return { to: 'exportManager', ...(task ? { task } : {}) };
  }
  if (a === 'models' && c === undefined) {
    const tab = b ?? 'tasks';
    const task = params.get('task');
    if (!(MODEL_TAB_IDS as readonly string[]).includes(tab)) return null;
    if (task !== null && !ID.test(task)) return null;
    return { to: 'models', tab: tab as ModelTabId, ...(task ? { task } : {}) };
  }
  if (b === undefined && (UNBUILT as readonly string[]).includes(a)) return { to: 'screen', id: a as UnbuiltScreenId };
  return null;
}

export const isKnownRoute = (path: string): boolean => parseRoute(path) !== null;

/** Where the app opens when the window loads (AC4 as approved: a reload keeps the hash; anything unknown goes Home). */
export function startPath(hash: string): string | null {
  const path = hash.replace(/^#/, '') || '/';
  return isKnownRoute(path) ? null : href({ to: 'home' });
}
