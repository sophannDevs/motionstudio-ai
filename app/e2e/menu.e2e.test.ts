// DEV-057 (DEC-047 item 8) in the built app: the application menu is the app's own, not Electron's default.
// The run is a development one, so it has the Develop menu; what it never has is the default View menu with its
// page-zoom and full-screen items.
import { afterAll, describe, expect, it } from 'vitest';
import { launch, type Launched } from './helpers';

let L: Launched | undefined;
afterAll(async () => {
  await L?.exit().catch(() => undefined);
});

interface Item {
  label: string;
  role: string;
  accelerator: string;
  top: string;
}

describe('the application menu', () => {
  it('replaces the default menu: no View menu, no page zoom or full screen, Reload and DevTools only under Develop', async () => {
    L = await launch();
    const items = await L.app.evaluate(({ Menu }) => {
      const out: { label: string; role: string; accelerator: string; top: string }[] = [];
      const visit = (m: Electron.Menu, top: string) => {
        for (const i of m.items) {
          const t = top || i.label;
          out.push({ label: i.label, role: String(i.role ?? '').toLowerCase(), accelerator: String(i.accelerator ?? ''), top: t });
          if (i.submenu) visit(i.submenu, t);
        }
      };
      const menu = Menu.getApplicationMenu();
      if (menu) visit(menu, '');
      return out;
    });
    const roles = (list: Item[]) => list.map((i) => i.role);
    expect(items.length).toBeGreaterThan(0); // a development run has the Develop menu
    for (const gone of ['viewmenu', 'resetzoom', 'zoomin', 'zoomout', 'togglefullscreen']) expect(roles(items)).not.toContain(gone);
    // Reload and the developer tools appear nowhere except the Develop menu of a development run.
    const outsideDevelop = items.filter((i) => i.top !== 'Develop');
    expect(outsideDevelop.filter((i) => ['reload', 'forcereload', 'toggledevtools'].includes(i.role))).toEqual([]);
    const develop = items.filter((i) => i.top === 'Develop' && i.role).map((i) => i.role);
    expect(develop).toEqual(['reload', 'forcereload', 'toggledevtools']);
  });
});
