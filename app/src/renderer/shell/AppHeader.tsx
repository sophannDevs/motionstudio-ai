// The one AppHeader (REQ-12 AC5). App-level screens (Home, Welcome, Models, Settings) have no project chip;
// the project chip, save state and Simulated badge arrive with project screens (M1).
import type { ReactNode } from 'react';

export function AppHeader({ title, leading, actions }: { title?: string; leading?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex h-58 shrink-0 items-center gap-12 border-b border-line-subtle bg-app px-24" data-component="AppHeader">
      {title ? <h1 className="text-h1 font-semibold">{title}</h1> : null}
      {leading}
      <div className="flex-1" />
      {actions ? <div className="flex items-center gap-8">{actions}</div> : null}
    </header>
  );
}
