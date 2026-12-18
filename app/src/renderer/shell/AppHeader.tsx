// The one AppHeader (REQ-12 AC5; COMPONENT_INVENTORY AppHeader `variant`). The standard header is 47 px with
// 0 18px padding (design/docs/DESIGN_SYSTEM.md §6.1); the editor is the one 40 px variant (§13 item 7).
// Screens outside the sidebar (the editor, Preview) set `homeLink` to show the logo that goes to Home.
// Home has no header in the design: it uses PageToolbar (DEV-064).
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { href } from '../nav';
import { cx } from '../ui/cx';

export type AppHeaderVariant = 'standard' | 'editor';

export function AppHeader({
  title,
  leading,
  actions,
  variant = 'standard',
  homeLink = false,
}: {
  title?: string;
  leading?: ReactNode;
  actions?: ReactNode;
  variant?: AppHeaderVariant;
  homeLink?: boolean;
}) {
  return (
    <header
      className={cx('flex shrink-0 items-center gap-12 border-b border-line-subtle bg-app px-18', variant === 'editor' ? 'h-40' : 'h-47')}
      data-component="AppHeader"
      data-variant={variant}
    >
      {homeLink ? (
        <NavLink to={href({ to: 'home' })} className="flex items-center gap-8 rounded-md px-4 text-body font-semibold text-fg hover:bg-raised" aria-label="MotionStudio AI, go to Home">
          <span className="flex h-24 w-24 items-center justify-center rounded-md bg-accent text-ctl-md font-bold text-fg" aria-hidden="true">
            M
          </span>
        </NavLink>
      ) : null}
      {title ? <h1 className={cx('font-semibold', variant === 'editor' ? 'text-h2' : 'text-h1')}>{title}</h1> : null}
      {leading}
      <div className="flex-1" />
      {actions ? <div className="flex items-center gap-8">{actions}</div> : null}
    </header>
  );
}

/** Home's top bar: a page toolbar, not an AppHeader (Home.dc.html:57; about 58 px in 01-home.png). */
export function PageToolbar({ title, leading, actions }: { title?: string; leading?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex h-58 shrink-0 items-center gap-12 border-b border-line-subtle bg-app px-24" data-component="PageToolbar">
      {title ? <h1 className="text-h1 font-semibold">{title}</h1> : null}
      {leading}
      <div className="flex-1" />
      {actions ? <div className="flex items-center gap-8">{actions}</div> : null}
    </header>
  );
}
