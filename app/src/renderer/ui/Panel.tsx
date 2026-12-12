import type { ReactNode } from 'react';
import { cx } from './cx';

export function Panel({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-lg border border-line-subtle bg-card', className)} aria-label={title}>
      {title ? <h2 className="border-b border-line-subtle px-16 py-10 text-h2 font-semibold">{title}</h2> : null}
      <div className="p-16">{children}</div>
    </section>
  );
}

export function Separator({ className }: { className?: string }) {
  return <hr className={cx('my-8 border-0 border-t border-line-subtle', className)} />;
}
