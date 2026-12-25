import { Link, NavLink, useLocation } from 'react-router';
import { href, parseRoute } from '../nav';
import { Icon } from '../ui';
import { cx } from '../ui/cx';
import { SCREENS } from './screens';
import { useUiStore } from '../state/uiStore';

function Logo() {
  return (
    <NavLink to={href({ to: 'home' })} className="flex h-58 items-center gap-10 px-18 text-h2 font-bold text-fg" aria-label="MotionStudio AI, go to Home">
      <span className="flex h-26 w-26 items-center justify-center rounded-md bg-accent text-ctl-md font-bold text-fg" aria-hidden="true">
        M
      </span>
      <span>
        MotionStudio <span className="text-accent-text">AI</span>
      </span>
    </NavLink>
  );
}

export function Sidebar() {
  const setHelpOpen = useUiStore((s) => s.setHelpOpen);
  const { pathname, search } = useLocation();
  // Templates is a tab of the Library, so the path alone does not say which of the two items is open.
  const here = pathname === '/library' && new URLSearchParams(search).get('tab') === 'templates' ? '/templates' : pathname;
  const item = 'flex h-34 items-center gap-10 rounded-lg px-10 text-body text-fg-2 hover:bg-raised hover:text-fg';
  const renderGroup = (group: 'main' | 'system') =>
    SCREENS.filter((s) => s.group === group).map((s) => {
      const active = here === s.path || here.startsWith(`${s.path}/`);
      return (
        <li key={s.id}>
          <Link to={href(parseRoute(s.path)!)} aria-current={active ? 'page' : undefined} className={cx(item, active && 'bg-raised font-semibold text-fg')}>
            <Icon name={s.icon} />
            <span className="flex-1">{s.label}</span>
            {s.availability.kind !== 'built' ? <span className="sr-only">(not available yet)</span> : null}
          </Link>
        </li>
      );
    });
  return (
    <aside className="flex h-full w-228 shrink-0 flex-col border-r border-line-subtle bg-panel">
      <Logo />
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-10 pb-12">
        <ul className="flex flex-col gap-2">{renderGroup('main')}</ul>
        <hr className="mx-8 my-8 border-0 border-t border-line-subtle" />
        <ul className="flex flex-col gap-2">
          {renderGroup('system')}
          <li>
            <button type="button" className={cx(item, 'w-full')} onClick={() => setHelpOpen(true)}>
              <Icon name="help" />
              <span>Help</span>
            </button>
          </li>
        </ul>
      </nav>
    </aside>
  );
}
