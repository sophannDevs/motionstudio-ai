// Typed routes, start-route validation, the history trail and the source rules of the navigation shell
// (SYS-02, REQ-05 AC1 and AC4; DEV-056).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHARACTER_TAB_IDS, href, isKnownRoute, parseRoute, startPath, type Route } from '../../src/renderer/nav/routes';
import { canGoBack, canGoForward, followHistory } from '../../src/renderer/nav/history';

const ROUTES: [Route, string][] = [
  [{ to: 'home' }, '/home'],
  [{ to: 'home', open: true }, '/home?open=1'],
  [{ to: 'home', create: true }, '/home?new=1'],
  [{ to: 'projects' }, '/projects'],
  [{ to: 'library' }, '/library'],
  [{ to: 'library', tab: 'motion' }, '/library?tab=motion'],
  [{ to: 'library', asset: 'a-desk' }, '/library?asset=a-desk'],
  [{ to: 'library', tab: 'templates' }, '/library?tab=templates'],
  [{ to: 'library', tab: 'templates', template: 'tpl-0123456789abcdef' }, '/library?tab=templates&template=tpl-0123456789abcdef'],
  [{ to: 'characters' }, '/characters'],
  [{ to: 'characters', id: 'robo' }, '/characters/robo'],
  ...CHARACTER_TAB_IDS.map((tab): [Route, string] => [{ to: 'characters', id: 'robo', tab }, `/characters/robo/${tab}`]),
  [{ to: 'editor' }, '/editor'],
  [{ to: 'editor', export: true }, '/editor?export=1'],
  [{ to: 'preview' }, '/preview'],
  [{ to: 'settings' }, '/settings'],
  [{ to: 'settings', section: 'shortcuts' }, '/settings/shortcuts'],
  [{ to: 'screen', id: 'voice' }, '/voice'],
  [{ to: 'exportManager' }, '/export/manager'],
  [{ to: 'exportManager', task: 't-1' }, '/export/manager?task=t-1'],
  [{ to: 'models', tab: 'tasks' }, '/models/tasks'],
];

describe('typed routes (REQ-05 AC1)', () => {
  it.each(ROUTES)('%j is %s, and parses back', (route, path) => {
    expect(href(route)).toBe(path);
    expect(parseRoute(path)).toEqual(route);
  });
  it('the root is a known route (the sidebar screens are checked in test/dom/nav.test.tsx)', () => {
    expect(isKnownRoute('/')).toBe(true);
  });
  it.each([
    '',
    'home',
    '//evil.example/home',
    '/nope',
    '/home/extra',
    '/characters/robo/secrets',
    '/characters/../../etc',
    '/characters/a%2Fb/overview',
    '/library?tab=voice',
    '/library?asset=../x',
    '/library?tab=templates&template=../x',
    '/library?tab=templates&template=constructor',
    '/templates/x',
    '/settings/Shortcuts',
    '/settings/a/b',
    'file:///C:/Users/x/project.msproj',
    'javascript:alert(1)',
    `/home?${'x'.repeat(600)}`,
    '/characters/%E0%A4%A',
    '/characters/constructor',
    '/characters/__proto__/overview',
    '/library?asset=toString',
  ])('rejects %j', (path) => {
    expect(parseRoute(path)).toBeNull();
  });
  it('leads /templates to the Templates tab of the Library', () => {
    expect(parseRoute('/templates')).toEqual({ to: 'library', tab: 'templates' });
    expect(parseRoute('/library?tab=assets')).toEqual({ to: 'library' });
  });
  it('ignores unknown query keys', () => {
    expect(parseRoute('/editor?t=24')).toEqual({ to: 'editor' });
  });
});

describe('start route (REQ-05 AC4 as approved: the hash survives a reload)', () => {
  it('keeps a known route', () => {
    for (const h of ['', '#', '#/', '#/editor', '#/characters/robo/rigging', '#/library?tab=motion']) expect(startPath(h), h).toBeNull();
  });
  it('sends anything else Home', () => {
    for (const h of ['#/nope', '#//evil', '#file:///x', '#/characters/robo/x']) expect(startPath(h), h).toBe('/home');
  });
});

describe('history trail (SYS-02 AC3)', () => {
  it('follows push, replace and pop', () => {
    let t = followHistory({ keys: [], index: 0 }, 'POP', 'a');
    expect([canGoBack(t), canGoForward(t)]).toEqual([false, false]);
    t = followHistory(t, 'PUSH', 'b');
    t = followHistory(t, 'PUSH', 'c');
    expect(t).toEqual({ keys: ['a', 'b', 'c'], index: 2 });
    t = followHistory(t, 'POP', 'b');
    expect([canGoBack(t), canGoForward(t)]).toEqual([true, true]);
    t = followHistory(t, 'REPLACE', 'b2');
    expect(t).toEqual({ keys: ['a', 'b2', 'c'], index: 1 });
    t = followHistory(t, 'PUSH', 'd');
    expect(t).toEqual({ keys: ['a', 'b2', 'd'], index: 2 });
    expect(canGoForward(t)).toBe(false);
    expect(followHistory(t, 'POP', 'zz')).toEqual({ keys: ['zz'], index: 0 });
  });
});

describe('source rules of the navigation shell', () => {
  const root = path.resolve(__dirname, '../../src/renderer');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = path.join(dir, n);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
    });
  const sources = files(root).map((f) => ({ f: path.relative(root, f).split(path.sep).join('/'), text: readFileSync(f, 'utf8') }));

  it('no screen navigates to a literal path: paths are built in nav/routes.ts', () => {
    const literal = /navigate\(\s*['"`]\/|\bto=\s*(?:["']\/|\{\s*[`'"]\/)/;
    const offenders = sources.filter((s) => !s.f.startsWith('nav/') && s.f !== 'router.tsx' && literal.test(s.text)).map((s) => s.f);
    expect(offenders).toEqual([]);
  });
  it('only the root layout uses useBlocker (one blocker per router)', () => {
    const offenders = sources.filter((s) => /\buseBlocker\b/.test(s.text) && s.f !== 'nav/RootLayout.tsx').map((s) => s.f);
    expect(offenders).toEqual([]);
  });
  it('only nav/ calls useNavigate', () => {
    const offenders = sources.filter((s) => /\buseNavigate\b/.test(s.text) && !s.f.startsWith('nav/')).map((s) => s.f);
    expect(offenders).toEqual([]);
  });
});
