// Settings › Help & docs (SCR-13; DEV-063 Q6). Only what exists: the keyboard shortcuts reference. Help articles
// (Could), article search and Report a problem are hidden until they exist (DQ-06; Settings.dc.html:124).
import { Link } from 'react-router';
import { Icon } from '../../ui';

export function HelpSection() {
  return (
    <section aria-labelledby="settings-section-title" className="flex flex-col gap-12">
      <div>
        <h2 id="settings-section-title" className="text-[1.45em] font-semibold">
          Help &amp; docs
        </h2>
        <p className="mt-4 text-body text-fg-2">Guides for each part of the app come in a later version.</p>
      </div>
      <div className="overflow-hidden rounded-lg border border-line bg-card">
        {/* DEV-056 replaces this literal target with its typed route when it merges. */}
        <Link to="/settings/shortcuts" data-help="shortcuts" className="flex items-center gap-12 px-16 py-12 text-body hover:bg-raised">
          <Icon name="keyboard" className="text-fg-2" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="font-semibold text-fg">Keyboard shortcuts</span>
            <span className="text-label text-fg-2">See every shortcut, and change the ones you use.</span>
          </span>
          <Icon name="forward" size={14} className="text-fg-3" />
        </Link>
      </div>
    </section>
  );
}
